(function (root) {
  const STORAGE_KEYS = Object.freeze({
    appStore: 'miami-trailer-quote-storage-v1',
    theme: 'miami-trailer-quote-theme-v2',
    legacyTheme: 'miami-trailer-quote-theme',
    colorPalette: 'miami-trailer-quote-color-palette-v1'
  });

  const ERROR_CODES = Object.freeze({
    STORAGE_UNAVAILABLE: 'STORAGE_UNAVAILABLE',
    QUOTA_EXCEEDED: 'QUOTA_EXCEEDED',
    INVALID_JSON: 'INVALID_JSON',
    RECORD_NOT_FOUND: 'RECORD_NOT_FOUND',
    DUPLICATE_ID: 'DUPLICATE_ID',
    INVALID_RECORD: 'INVALID_RECORD',
    FAILED_SAVE: 'FAILED_SAVE',
    FAILED_UPDATE: 'FAILED_UPDATE',
    FAILED_DELETE: 'FAILED_DELETE'
  });

  function nowIso() {
    return new Date().toISOString();
  }

  function clone(value) {
    if (value == null) return value;
    return JSON.parse(JSON.stringify(value));
  }

  function createPersistenceError(code, message, details = {}) {
    return {
      ok: false,
      code,
      error: message,
      message,
      details: clone(details)
    };
  }

  function blankStore() {
    return { version: 1, customers: [], quotes: [], counters: { quoteYear: null, quoteSequence: 0 } };
  }

  function migrateStore(store) {
    const next = { ...blankStore(), ...(store && typeof store === 'object' ? store : {}) };
    next.customers = Array.isArray(next.customers) ? next.customers : [];
    next.quotes = Array.isArray(next.quotes) ? next.quotes : [];
    next.counters = next.counters && typeof next.counters === 'object'
      ? { quoteYear: null, quoteSequence: 0, ...next.counters }
      : blankStore().counters;
    next.version = 1;
    return next;
  }

  function storageAvailable(storage) {
    return Boolean(storage && typeof storage.getItem === 'function' && typeof storage.setItem === 'function');
  }

  function classifyStorageError(error, fallbackCode) {
    const name = String(error?.name || '');
    const message = String(error?.message || '');
    if (/quota/i.test(name) || /quota/i.test(message)) return ERROR_CODES.QUOTA_EXCEEDED;
    return fallbackCode;
  }

  function createJsonStorageAdapter(options = {}) {
    const storage = options.storage || root.localStorage;
    const logger = options.logger || root.console || console;
    const invalidJsonBackups = {};

    function readJson(key, fallbackFactory = () => null) {
      if (!storageAvailable(storage)) {
        return { ok: false, value: fallbackFactory(), error: createPersistenceError(ERROR_CODES.STORAGE_UNAVAILABLE, 'Local storage is not available.') };
      }
      let raw = null;
      try {
        raw = storage.getItem(key);
      } catch (error) {
        return { ok: false, value: fallbackFactory(), error: createPersistenceError(ERROR_CODES.STORAGE_UNAVAILABLE, 'Unable to read local storage.', { cause: error?.message }) };
      }
      if (!raw) return { ok: true, value: fallbackFactory(), empty: true };
      try {
        return { ok: true, value: JSON.parse(raw) };
      } catch (error) {
        invalidJsonBackups[key] = { raw, capturedAt: nowIso() };
        try {
          logger.warn?.(`Invalid JSON in local persistence key: ${key}`);
        } catch (_) {}
        return {
          ok: false,
          value: fallbackFactory(),
          error: createPersistenceError(ERROR_CODES.INVALID_JSON, 'Stored local data is invalid and was ignored for this session.', { key })
        };
      }
    }

    function writeJson(key, value) {
      if (!storageAvailable(storage)) {
        return createPersistenceError(ERROR_CODES.STORAGE_UNAVAILABLE, 'Local storage is not available.');
      }
      try {
        storage.setItem(key, JSON.stringify(value));
        return { ok: true };
      } catch (error) {
        const code = classifyStorageError(error, ERROR_CODES.FAILED_SAVE);
        return createPersistenceError(code, 'Unable to save local data.', { key, cause: error?.message });
      }
    }

    function readText(key) {
      if (!storageAvailable(storage)) return null;
      try {
        return storage.getItem(key);
      } catch (_) {
        return null;
      }
    }

    function writeText(key, value) {
      if (!storageAvailable(storage)) {
        return createPersistenceError(ERROR_CODES.STORAGE_UNAVAILABLE, 'Local storage is not available.');
      }
      try {
        storage.setItem(key, String(value));
        return { ok: true };
      } catch (error) {
        const code = classifyStorageError(error, ERROR_CODES.FAILED_SAVE);
        return createPersistenceError(code, 'Unable to save local setting.', { key, cause: error?.message });
      }
    }

    function remove(key) {
      if (!storageAvailable(storage)) {
        return createPersistenceError(ERROR_CODES.STORAGE_UNAVAILABLE, 'Local storage is not available.');
      }
      try {
        storage.removeItem(key);
        return { ok: true };
      } catch (error) {
        return createPersistenceError(ERROR_CODES.FAILED_DELETE, 'Unable to remove local setting.', { key, cause: error?.message });
      }
    }

    return { readJson, writeJson, readText, writeText, remove, invalidJsonBackups };
  }

  function createStoreRepository(adapter = createJsonStorageAdapter()) {
    let lastError = null;

    function loadStore() {
      const result = adapter.readJson(STORAGE_KEYS.appStore, blankStore);
      lastError = result.error || null;
      return migrateStore(result.value);
    }

    function saveStore(store) {
      const result = adapter.writeJson(STORAGE_KEYS.appStore, migrateStore(store));
      lastError = result.ok ? null : result;
      return result;
    }

    function replaceCollectionItem(collection, record) {
      if (!record || typeof record !== 'object' || !record.id) {
        return createPersistenceError(ERROR_CODES.INVALID_RECORD, 'Record must include an id.');
      }
      const store = loadStore();
      const rows = Array.isArray(store[collection]) ? store[collection] : [];
      const idx = rows.findIndex(item => item.id === record.id);
      if (idx >= 0) rows[idx] = clone(record);
      else rows.push(clone(record));
      store[collection] = rows;
      const saved = saveStore(store);
      return saved.ok ? { ok: true, record: clone(record), store: clone(store) } : saved;
    }

    function deleteCollectionItem(collection, id) {
      const store = loadStore();
      const rows = Array.isArray(store[collection]) ? store[collection] : [];
      const before = rows.length;
      store[collection] = rows.filter(item => item.id !== id);
      if (store[collection].length === before) {
        return createPersistenceError(ERROR_CODES.RECORD_NOT_FOUND, 'Record not found.', { id });
      }
      const saved = saveStore(store);
      return saved.ok ? { ok: true, store: clone(store) } : createPersistenceError(ERROR_CODES.FAILED_DELETE, saved.error || 'Failed to delete record.', { id });
    }

    function list(collection) {
      return clone(loadStore()[collection] || []);
    }

    function get(collection, id) {
      return clone((loadStore()[collection] || []).find(item => item.id === id) || null);
    }

    function replaceStore(store) {
      return saveStore(store);
    }

    return {
      storageKey: STORAGE_KEYS.appStore,
      loadStore,
      saveStore,
      replaceStore,
      getLastError: () => clone(lastError),
      list,
      get,
      replaceCollectionItem,
      deleteCollectionItem
    };
  }

  function matchesText(record, query, fields) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return true;
    return fields.map(field => String(field(record) || '').toLowerCase()).join(' ').includes(q);
  }

  function createCustomerRepository(storeRepository) {
    return {
      listCustomers() {
        return storeRepository.list('customers');
      },
      getCustomerById(id) {
        return storeRepository.get('customers', id);
      },
      createCustomer(customer) {
        if (this.getCustomerById(customer?.id)) {
          return createPersistenceError(ERROR_CODES.DUPLICATE_ID, 'Customer already exists.', { id: customer.id });
        }
        return storeRepository.replaceCollectionItem('customers', customer);
      },
      updateCustomer(id, changes) {
        const existing = this.getCustomerById(id);
        if (!existing) return createPersistenceError(ERROR_CODES.RECORD_NOT_FOUND, 'Customer not found.', { id });
        return storeRepository.replaceCollectionItem('customers', { ...existing, ...clone(changes), id });
      },
      upsertCustomer(customer) {
        return storeRepository.replaceCollectionItem('customers', customer);
      },
      deleteCustomer(id) {
        return storeRepository.deleteCollectionItem('customers', id);
      },
      restoreCustomer(id) {
        const existing = this.getCustomerById(id);
        if (!existing) return createPersistenceError(ERROR_CODES.RECORD_NOT_FOUND, 'Customer not found.', { id });
        return this.updateCustomer(id, { deletedAt: null });
      },
      searchCustomers(criteria = {}) {
        return this.listCustomers().filter(customer => matchesText(customer, criteria.query, [
          item => `${item.firstName || ''} ${item.lastName || ''}`,
          item => item.businessName,
          item => item.email,
          item => item.phone
        ]));
      }
    };
  }

  function quoteDateMs(quote) {
    return new Date(quote.createdAt || quote.updatedAt || 0).getTime();
  }

  function createQuoteRepository(storeRepository) {
    return {
      listQuotes() {
        return storeRepository.list('quotes');
      },
      getQuoteById(id) {
        return storeRepository.get('quotes', id);
      },
      createQuote(quote) {
        if (this.getQuoteById(quote?.id)) {
          return createPersistenceError(ERROR_CODES.DUPLICATE_ID, 'Quote already exists.', { id: quote.id });
        }
        return storeRepository.replaceCollectionItem('quotes', quote);
      },
      updateQuote(id, changes) {
        const existing = this.getQuoteById(id);
        if (!existing) return createPersistenceError(ERROR_CODES.RECORD_NOT_FOUND, 'Quote not found.', { id });
        return storeRepository.replaceCollectionItem('quotes', { ...existing, ...clone(changes), id });
      },
      upsertQuote(quote) {
        return storeRepository.replaceCollectionItem('quotes', quote);
      },
      deleteQuote(id) {
        return storeRepository.deleteCollectionItem('quotes', id);
      },
      duplicateQuote(id) {
        const existing = this.getQuoteById(id);
        if (!existing) return createPersistenceError(ERROR_CODES.RECORD_NOT_FOUND, 'Quote not found.', { id });
        const copy = clone(existing);
        delete copy.id;
        delete copy.quoteNumber;
        return { ok: true, quote: copy };
      },
      searchQuotes(criteria = {}) {
        return this.filterQuotes(criteria);
      },
      filterQuotes(criteria = {}) {
        const query = String(criteria.query || '').toLowerCase();
        const from = criteria.dateFrom ? new Date(criteria.dateFrom).getTime() : null;
        const to = criteria.dateTo ? new Date(criteria.dateTo).getTime() : null;
        return this.listQuotes().filter(quote => {
          const text = [
            quote.quoteNumber,
            `${quote.customer?.firstName || ''} ${quote.customer?.lastName || ''}`,
            quote.customer?.businessName,
            quote.customer?.email,
            quote.status
          ].join(' ').toLowerCase();
          if (query && !text.includes(query)) return false;
          if (criteria.status && quote.status !== criteria.status) return false;
          if (criteria.customerId && quote.customer?.id !== criteria.customerId) return false;
          const dateMs = quoteDateMs(quote);
          if (from && dateMs < from) return false;
          if (to && dateMs > to) return false;
          return true;
        });
      }
    };
  }

  function createSettingsRepository(adapter = createJsonStorageAdapter()) {
    return {
      getSetting(key) {
        if (key === 'theme') return adapter.readText(STORAGE_KEYS.theme) || adapter.readText(STORAGE_KEYS.legacyTheme);
        if (key === 'colorPalette') return adapter.readJson(STORAGE_KEYS.colorPalette, () => null).value;
        return null;
      },
      setSetting(key, value) {
        if (key === 'theme') {
          const primary = adapter.writeText(STORAGE_KEYS.theme, value);
          if (!primary.ok) return primary;
          return adapter.writeText(STORAGE_KEYS.legacyTheme, value);
        }
        if (key === 'colorPalette') return adapter.writeJson(STORAGE_KEYS.colorPalette, value);
        return createPersistenceError(ERROR_CODES.INVALID_RECORD, 'Unknown setting key.', { key });
      },
      getAllSettings() {
        return {
          theme: this.getSetting('theme'),
          colorPalette: this.getSetting('colorPalette')
        };
      },
      resetSettings() {
        const palette = adapter.remove(STORAGE_KEYS.colorPalette);
        return palette.ok ? { ok: true } : palette;
      }
    };
  }

  function createLocalStoragePersistence(options = {}) {
    const adapter = createJsonStorageAdapter(options);
    const storeRepository = createStoreRepository(adapter);
    return {
      type: 'localStorage',
      keys: STORAGE_KEYS,
      errors: ERROR_CODES,
      createError: createPersistenceError,
      adapter,
      store: storeRepository,
      customers: createCustomerRepository(storeRepository),
      quotes: createQuoteRepository(storeRepository),
      settings: createSettingsRepository(adapter)
    };
  }

  root.MTQ_STORAGE_KEYS = STORAGE_KEYS;
  root.MTQ_PERSISTENCE_ERRORS = ERROR_CODES;
  root.createLocalStoragePersistence = createLocalStoragePersistence;
})(typeof window !== 'undefined' ? window : globalThis);
