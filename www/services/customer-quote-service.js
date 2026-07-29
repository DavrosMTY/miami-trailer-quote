(function (root) {
  const QUOTE_STATUSES = [
    'Draft',
    'Ready',
    'Sent',
    'Accepted',
    'Rejected',
    'Expired',
    'Archived'
  ];

  function nowIso() {
    return new Date().toISOString();
  }

  function makeId(prefix) {
    const random = Math.random().toString(36).slice(2, 9);
    return `${prefix}-${Date.now().toString(36)}-${random}`;
  }

  function localBlankStore() {
    return { version: 1, customers: [], quotes: [], counters: { quoteYear: null, quoteSequence: 0 } };
  }

  function blankStore() {
    return localBlankStore();
  }

  function demoModeEnabled() {
    return typeof root.isDemoMode === 'function' && root.isDemoMode();
  }

  function canPersistRealData() {
    return !demoModeEnabled() || root.demoGuards?.canPersistRealData?.() === true;
  }

  function canRunDestructiveActions() {
    return !demoModeEnabled() || root.demoGuards?.canRunDestructiveActions?.() === true;
  }

  function demoStore() {
    root.__demoQuoteStore = migrateStore(root.__demoQuoteStore || root.demoData?.store || localBlankStore());
    return root.__demoQuoteStore;
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value ?? null));
  }

  function activePersistence() {
    return root.activePersistenceProvider?.getProvider?.() || root.persistenceProvider;
  }

  function migrateStore(store) {
    const next = { ...localBlankStore(), ...store };
    next.customers = Array.isArray(next.customers) ? next.customers : [];
    next.quotes = Array.isArray(next.quotes) ? next.quotes : [];
    next.counters = next.counters && typeof next.counters === 'object' ? { quoteYear:null, quoteSequence:0, ...next.counters } : localBlankStore().counters;
    next.version = 1;
    return next;
  }

  async function loadStore() {
    if (!canPersistRealData()) return demoStore();
    return await activePersistence()?.store?.loadStore?.() || localBlankStore();
  }

  async function saveStore(store) {
    if (!canPersistRealData()) {
      root.__demoQuoteStore = migrateStore(store);
      return { ok:true, demo:true };
    }
    return await activePersistence()?.store?.saveStore?.(migrateStore(store)) || { ok:false, error:'Persistence provider is unavailable.' };
  }

  function fullName(customer = {}) {
    return [customer.firstName, customer.lastName].filter(Boolean).join(' ').trim();
  }

  function normalizeCustomer(input = {}) {
    return {
      id: input.id || makeId('cust'),
      firstName: String(input.firstName || '').trim(),
      lastName: String(input.lastName || '').trim(),
      businessName: String(input.businessName || '').trim(),
      email: String(input.email || '').trim(),
      phone: String(input.phone || '').trim(),
      address: String(input.address || '').trim(),
      city: String(input.city || '').trim(),
      state: String(input.state || '').trim(),
      zipCode: String(input.zipCode || '').trim(),
      preferredLanguage: String(input.preferredLanguage || 'English').trim(),
      foodConcept: String(input.foodConcept || '').trim(),
      numberOfWorkers: Math.max(0, Number(input.numberOfWorkers) || 0),
      financingInterest: Boolean(input.financingInterest),
      notes: String(input.notes || '').trim(),
      createdAt: input.createdAt || nowIso(),
      updatedAt: nowIso()
    };
  }

  function validateCustomer(input = {}, options = {}) {
    const mode = options.mode || 'draft';
    const errors = {};
    const customer = normalizeCustomer(input);
    const requireForSend = mode !== 'draft';
    if (requireForSend && !customer.firstName && !customer.businessName) errors.firstName = 'First name or business name is required before sending.';
    if (requireForSend && !customer.lastName && !customer.businessName) errors.lastName = 'Last name or business name is required before sending.';
    if (customer.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) errors.email = 'Enter a valid email address.';
    const phoneDigits = customer.phone.replace(/\D/g, '');
    if (customer.phone && (phoneDigits.length < 7 || phoneDigits.length > 15)) errors.phone = 'Enter a reasonable phone number.';
    if (customer.zipCode && !/^\d{5}(-\d{4})?$/.test(customer.zipCode)) errors.zipCode = 'Enter a valid US ZIP code.';
    if (Number(input.numberOfWorkers) < 0) errors.numberOfWorkers = 'Number of workers cannot be negative.';
    return { ok: Object.keys(errors).length === 0, errors, customer };
  }

  function generateQuoteNumber(store, date = new Date()) {
    const year = date.getFullYear();
    const nextStore = migrateStore(store);
    if (nextStore.counters.quoteYear !== year) {
      nextStore.counters.quoteYear = year;
      nextStore.counters.quoteSequence = 0;
    }
    const used = new Set(nextStore.quotes.map(q => q.quoteNumber));
    let number;
    do {
      nextStore.counters.quoteSequence += 1;
      const prefix = root.appProfile?.quotePrefix || root.companyConfig?.branch?.code || 'MIA';
      number = `${prefix}-${year}-${String(nextStore.counters.quoteSequence).padStart(4, '0')}`;
    } while (used.has(number));
    return { quoteNumber:number, store:nextStore };
  }

  function normalizeQuote(input = {}, store = localBlankStore()) {
    const createdAt = input.createdAt || nowIso();
    const updatedAt = nowIso();
    const expirationDate = input.expirationDate || new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString();
    let quoteNumber = input.quoteNumber;
    let nextStore = store;
    if (!quoteNumber) {
      const generated = generateQuoteNumber(nextStore);
      quoteNumber = generated.quoteNumber;
      nextStore = generated.store;
    }
    const technicalDataSnapshot=input.technicalDataSnapshot||root.profileTechnicalDataRegistryService?.createTechnicalDataSnapshot?.({
      equipmentIds:(input.equipment||[]).map(item=>item.equipmentId||item.catalogItemId||item.id).filter(Boolean),
      trailerId:input.trailerConfiguration?.trailerId||input.trailerConfiguration?.id||null,
      packageIds:input.technicalPackageIds||[]
    })||null;
    const legacyQuote = {
        id: input.id || makeId('quote'),
        schemaVersion: input.schemaVersion,
        domainModel: clone(input.domainModel || null),
        revision: Number(input.revision || 1),
        quoteNumber,
        createdAt,
        updatedAt,
        expirationDate,
        status: QUOTE_STATUSES.includes(input.status) ? input.status : 'Draft',
        commercialStatus: String(input.commercialStatus || input.status || 'Draft').toLowerCase(),
        quoteSeriesId: input.quoteSeriesId || input.id || null,
        revisionNumber: Math.max(1, Number(input.revisionNumber || input.revision || 1)),
        previousRevisionId: input.previousRevisionId || null,
        revisionReason: input.revisionReason || null,
        sentSnapshots: clone(input.sentSnapshots || []),
        statusHistory: clone(input.statusHistory || []),
        archivedAt: input.archivedAt || null,
        customer: normalizeCustomer(input.customer || {}),
        seller: String(input.seller || '').trim(),
        branch: input.branch || root.appProfile?.quotePrefix || root.companyConfig?.branch?.code || 'MIA',
        trailerConfiguration: clone(input.trailerConfiguration || {}),
        businessConcept: clone(input.businessConcept || {}),
        equipment: clone(input.equipment || []),
        technicalDataSnapshot: clone(technicalDataSnapshot),
        additionalFeatures: clone(input.additionalFeatures || []),
        fees: clone(input.fees || []),
        discounts: clone(input.discounts || []),
        taxes: clone(input.taxes || {}),
        calculationBreakdown: clone(input.calculationBreakdown || {}),
        finalTotal: Number(input.finalTotal || input.calculationBreakdown?.finalTotal || 0),
        downPayment: Number(input.downPayment || input.calculationBreakdown?.downPayment || 0),
        remainingBalance: Number(input.remainingBalance || input.calculationBreakdown?.remainingBalance || 0),
        notes: String(input.notes || '').trim(),
        metadata: clone(input.metadata || input.domainModel?.metadata || {}),
        termsAndConditions: clone(input.termsAndConditions || [])
      };
    const domainModel = root.quoteDomainModelV2?.legacyQuoteToV2?.(legacyQuote);
    if (domainModel) {
      legacyQuote.schemaVersion = 2;
      legacyQuote.revision = domainModel.revision;
      legacyQuote.domainModel = domainModel;
    }
    return { quote: legacyQuote, store: nextStore };
  }

  function upsertCustomerInStore(store, customer) {
    const normalized = normalizeCustomer(customer);
    const idx = store.customers.findIndex(c => c.id === normalized.id);
    if (idx >= 0) store.customers[idx] = { ...store.customers[idx], ...normalized, updatedAt: nowIso() };
    else store.customers.push(normalized);
    return normalized;
  }

  let writeQueue = Promise.resolve();
  function enqueueWrite(operation) {
    const run = writeQueue.then(operation, operation);
    writeQueue = run.catch(() => {});
    return run;
  }

  const customerService = {
    validate: validateCustomer,
    async list(options = {}) {
      const provider = activePersistence();
      if (provider?.type === 'sqlite') {
        const customers = options.query ? await provider.customers.searchCustomers({ query: options.query }) : await provider.customers.listCustomers();
        const quotes = await provider.quotes.listQuotes();
        return customers.map(c => {
          const related = quotes.filter(q => (q.customerId || q.customer?.id) === c.id);
          return { ...c, displayName: fullName(c), quoteCount: related.length, totalQuotedValue: related.reduce((sum, q) => sum + Number(q.finalTotal || 0), 0), lastQuoteDate: related.map(q => q.updatedAt || q.createdAt).sort().pop() || '' };
        });
      }
      const store = await loadStore();
      const q = String(options.query || '').toLowerCase();
      return store.customers
        .filter(c => !q || [fullName(c), c.businessName, c.email, c.phone].join(' ').toLowerCase().includes(q))
        .map(c => {
          const quotes = store.quotes.filter(qt => qt.customer?.id === c.id);
          const totalQuotedValue = quotes.reduce((sum, qt) => sum + Number(qt.finalTotal || 0), 0);
          const lastQuoteDate = quotes.map(qt => qt.updatedAt || qt.createdAt).sort().pop() || '';
          return { ...c, displayName: fullName(c), quoteCount: quotes.length, totalQuotedValue, lastQuoteDate };
        });
    },
    async getById(id) {
      const provider = activePersistence();
      if (provider?.type === 'sqlite') return provider.customers.getCustomerById(id);
      const store = await loadStore();
      return store.customers.find(c => c.id === id) || null;
    },
    async save(customer) {
      const validation = validateCustomer(customer, { mode:'draft' });
      if (!validation.ok) return { ok:false, errors:validation.errors };
      return enqueueWrite(async () => {
        const provider = activePersistence();
        if (provider?.type === 'sqlite') {
          const existing = await provider.customers.getCustomerById(validation.customer.id);
          return existing ? provider.customers.updateCustomer(validation.customer.id, validation.customer) : provider.customers.createCustomer(validation.customer);
        }
        const store = await loadStore();
        const saved = upsertCustomerInStore(store, validation.customer);
        const result = await saveStore(store);
        return result.ok ? { ok:true, customer:saved } : result;
      });
    }
  };

  const quoteService = {
    statuses: QUOTE_STATUSES,
    async generateQuoteNumber() {
      return enqueueWrite(async () => {
        const provider = activePersistence();
        if (provider?.type === 'sqlite') return provider.counters.getNextQuoteNumber();
        const store = await loadStore();
        const generated = generateQuoteNumber(store);
        await saveStore(generated.store);
        return generated.quoteNumber;
      });
    },
    async list(options = {}) {
      const provider = activePersistence();
      if (provider?.type === 'sqlite') {
        let rows = await provider.quotes.filterQuotes(options);
        if (options.query) {
          const query = String(options.query).toLowerCase();
          rows = rows.filter(q => [
            q.quoteNumber,
            fullName(q.customer),
            q.customer?.businessName,
            q.customer?.email,
            q.status
          ].join(' ').toLowerCase().includes(query));
        }
        if (!options.includeArchived && options.status !== 'Archived') rows=rows.filter(q=>String(q.status||'').toLowerCase()!=='archived');
        const from = options.dateFrom ? new Date(options.dateFrom).getTime() : null;
        const to = options.dateTo ? new Date(options.dateTo).getTime() : null;
        rows = rows.filter(q => { const time = new Date(q.createdAt || q.updatedAt || 0).getTime(); return (!from || time >= from) && (!to || time <= to); });
        const sortBy = options.sortBy || 'dateDesc';
        return rows.sort((a, b) => sortBy === 'dateAsc' ? String(a.updatedAt||a.createdAt).localeCompare(String(b.updatedAt||b.createdAt)) : sortBy === 'totalAsc' ? Number(a.finalTotal || 0) - Number(b.finalTotal || 0) : sortBy === 'totalDesc' ? Number(b.finalTotal || 0) - Number(a.finalTotal || 0) : String(b.updatedAt||b.createdAt).localeCompare(String(a.updatedAt||a.createdAt)));
      }
      const store = await loadStore();
      const query = String(options.query || '').toLowerCase();
      const from = options.dateFrom ? new Date(options.dateFrom).getTime() : null;
      const to = options.dateTo ? new Date(options.dateTo).getTime() : null;
      let rows = store.quotes.filter(q => {
        if(!options.includeArchived&&options.status!=='Archived'&&String(q.status||'').toLowerCase()==='archived')return false;
        const dateMs = new Date(q.createdAt || q.updatedAt || 0).getTime();
        const text = [q.quoteNumber, fullName(q.customer), q.customer?.businessName, q.customer?.email, q.status].join(' ').toLowerCase();
        if (query && !text.includes(query)) return false;
        if (options.status && q.status !== options.status) return false;
        if (options.customerId && q.customer?.id !== options.customerId) return false;
        if (from && dateMs < from) return false;
        if (to && dateMs > to) return false;
        return true;
      });
      const sortBy = options.sortBy || 'dateDesc';
      rows.sort((a, b) => {
        if (sortBy === 'dateAsc') return String(a.createdAt).localeCompare(String(b.createdAt));
        if (sortBy === 'totalAsc') return Number(a.finalTotal || 0) - Number(b.finalTotal || 0);
        if (sortBy === 'totalDesc') return Number(b.finalTotal || 0) - Number(a.finalTotal || 0);
        return String(b.updatedAt||b.createdAt).localeCompare(String(a.updatedAt||a.createdAt));
      });
      return rows;
    },
    async getById(id) {
      const provider = activePersistence();
      if (provider?.type === 'sqlite') return provider.quotes.getQuoteById(id);
      const store = await loadStore();
      return store.quotes.find(q => q.id === id) || null;
    },
    async save(input, options = {}) {
      const correlationId = `qa-save-${Date.now()}-${Math.random().toString(36).slice(2,10)}`;
      const failure = (stage, code, entity, error, retryable = true) => {
        const value = { ok:false, stage, code, entity, retryable, correlationId, error:`${stage}: ${code} (${entity}). ${retryable ? 'You can retry this save.' : 'Review the quote before retrying.'}` };
        console.error('[qa-save-diagnostic]', { ...value, technicalDetail:String(error?.technicalDetail || error?.message || error || '') });
        root.__QA_LAST_SAVE_ERROR__ = { ...value, technicalDetail:String(error?.technicalDetail || error?.message || error || ''), occurredAt:new Date().toISOString() };
        return value;
      };
      const mode = options.mode || input.status || 'Draft';
      const customerValidation = validateCustomer(input.customer || {}, { mode: mode === 'Draft' ? 'draft' : 'send' });
      if (!customerValidation.ok) return { ...failure('customer-validation','CUSTOMER_RESOLUTION_FAILED','customer',customerValidation.errors,false), errors:customerValidation.errors };
      return enqueueWrite(async () => {
        const provider = activePersistence();
        if (provider?.type === 'sqlite') {
          let createdCustomerId = null;
          try {
            const existingQuote = input.id ? await provider.quotes.getQuoteById(input.id) : null;
            const quoteNumber = existingQuote?.quoteNumber || input.quoteNumber || await provider.counters.getNextQuoteNumber();
            const normalized = normalizeQuote({ ...input, quoteNumber, customer: customerValidation.customer, status: mode }, localBlankStore()).quote;
            const existingCustomer = await provider.customers.getCustomerById(normalized.customer.id);
            const customerResult = options.customerWrite === 'snapshot-only' && existingCustomer
              ? { ok:true, customer:existingCustomer }
              : existingCustomer ? await provider.customers.updateCustomer(normalized.customer.id, normalized.customer) : await provider.customers.createCustomer(normalized.customer);
            if (!customerResult.ok) return failure('customer-resolution','CUSTOMER_RESOLUTION_FAILED','customer',customerResult);
            if (!existingCustomer) createdCustomerId = normalized.customer.id;
            normalized.customerId = normalized.customer.id;
            const quoteResult = existingQuote ? await provider.quotes.updateQuote(existingQuote.id, normalized) : await provider.quotes.createQuote(normalized);
            if (!quoteResult?.ok) {
              if (createdCustomerId) await provider.customers.deleteCustomer(createdCustomerId);
              return failure(existingQuote?'quote-update':'quote-insert',quoteResult?.code==='SQLITE_CONSTRAINT_FAILED'?'SQLITE_CONSTRAINT_FAILED':existingQuote?'QUOTE_UPDATE_FAILED':'QUOTE_INSERT_FAILED','quote',quoteResult);
            }
            root.__QA_LAST_SAVE_ERROR__ = null;
            return { ...quoteResult, correlationId };
          } catch (error) {
            if (createdCustomerId) {
              try { await provider.customers.deleteCustomer(createdCustomerId); }
              catch (rollbackError) { console.error('[qa-save-rollback-failed]', { correlationId, createdCustomerId, technicalDetail:String(rollbackError) }); }
            }
            return failure(input.id?'quote-update':'quote-insert',/constraint|unique|foreign key/i.test(String(error))?'SQLITE_CONSTRAINT_FAILED':input.id?'QUOTE_UPDATE_FAILED':'QUOTE_INSERT_FAILED','quote',error);
          }
        }
        let store = await loadStore();
        const normalized = normalizeQuote({ ...input, customer:customerValidation.customer, status:mode }, store);
        store = normalized.store;
        const customer = upsertCustomerInStore(store, normalized.quote.customer);
        normalized.quote.customer = customer;
        const idx = store.quotes.findIndex(q => q.id === normalized.quote.id);
        if (idx >= 0) store.quotes[idx] = { ...store.quotes[idx], ...normalized.quote, createdAt:store.quotes[idx].createdAt, updatedAt:nowIso() };
        else store.quotes.push(normalized.quote);
        const result = await saveStore(store);
        return result.ok ? { ok:true, quote: idx >= 0 ? store.quotes[idx] : normalized.quote } : result;
      });
    },
    async update(id, patch) {
      const existing = await quoteService.getById(id);
      if (!existing) return { ok:false, error:'Quote not found.' };
      return await quoteService.save({ ...existing, ...patch, id }, { mode: patch.status || existing.status });
    },
    async duplicate(id) {
      const provider = activePersistence();
      if (provider?.type === 'sqlite') return enqueueWrite(() => provider.quotes.duplicateQuote(id, { status:'Draft', commercialStatus:'draft', sentSnapshots:[], statusHistory:[] }));
      const existing = await quoteService.getById(id);
      if (!existing) return { ok:false, error:'Quote not found.' };
      const copy = clone(existing);
      delete copy.id;
      delete copy.quoteNumber;
      copy.status = 'Draft';
      copy.commercialStatus = 'draft';
      copy.sentSnapshots = [];
      copy.statusHistory = [];
      return await quoteService.save(copy, { mode:'Draft' });
    },
    async delete(id) {
      if (!canRunDestructiveActions()) return { ok:false, error:root.demoGuards?.message?.('Deleting quotes') || 'Deleting quotes is disabled in demo mode.' };
      return enqueueWrite(async () => {
        const provider = activePersistence();
        if (provider?.type === 'sqlite') return provider.quotes.deleteQuote(id);
        const store = await loadStore();
        const before = store.quotes.length;
        store.quotes = store.quotes.filter(q => q.id !== id);
        if (store.quotes.length === before) return { ok:false, error:'Quote not found.' };
        return await saveStore(store);
      });
    },
    async changeStatus(id, status) {
      if (!QUOTE_STATUSES.includes(status)) return { ok:false, error:'Invalid quote status.' };
      return await quoteService.update(id, { status });
    },
    async createRevision(id, reason) {
      const existing = await quoteService.getById(id);
      if (!existing) return { ok:false, error:'Quote not found.' };
      try {
        const revision = root.quoteLifecycleService.createRevision(existing, reason);
        delete revision.quoteNumber;
        const base = existing.quoteNumber.replace(/-R\d+$/i, '');
        revision.quoteNumber = `${base}-R${revision.revisionNumber}`;
        return await quoteService.save(revision, { mode:'Draft', customerWrite:'snapshot-only' });
      } catch (error) { return { ok:false, error:error.message }; }
    },
    async archive(id) {
      const existing = await quoteService.getById(id);
      if (!existing) return { ok:false, error:'Quote not found.' };
      const archivedAt = nowIso();
      const provider = activePersistence();
      if (provider?.type === 'sqlite') {
        return enqueueWrite(() => provider.quotes.updateQuote(id, {
          ...existing,
          status:'Archived',
          commercialStatus:'archived',
          archivedAt
        }));
      }
      const store = await loadStore();
      const index = store.quotes.findIndex(quote => quote.id === id);
      if (index < 0) return { ok:false, error:'Quote not found.' };
      store.quotes[index] = {
        ...store.quotes[index],
        status:'Archived',
        commercialStatus:'archived',
        archivedAt,
        updatedAt:archivedAt
      };
      const result = await saveStore(store);
      return result.ok ? { ok:true, quote:store.quotes[index] } : result;
    },
    _loadStore: loadStore,
    _saveStore: saveStore,
    _blankStore: blankStore,
    _generateQuoteNumberFromStore: generateQuoteNumber
  };

  root.customerService = customerService;
  root.quoteService = quoteService;
})(typeof window !== 'undefined' ? window : globalThis);
