(function (root) {
  function asAsync(fn, context) {
    return async function (...args) {
      return fn.apply(context, args);
    };
  }

  function createAsyncLocalStorageAdapter(options = {}) {
    if (typeof root.createLocalStoragePersistence !== 'function') {
      throw new Error('LocalStorage repository is not loaded.');
    }
    const local = root.createLocalStoragePersistence(options);

    return {
      type: 'localStorage',
      providerType: 'async-localStorage-adapter',
      isAsync: true,
      schemaVersion: 1,
      capabilities: {
        transactions: false,
        persistent: true,
        offline: true
      },
      keys: local.keys,
      errors: local.errors,
      createError: local.createError,
      store: {
        storageKey: local.store.storageKey,
        loadStore: asAsync(local.store.loadStore, local.store),
        saveStore: asAsync(local.store.saveStore, local.store),
        replaceStore: asAsync(local.store.replaceStore, local.store),
        getLastError: asAsync(local.store.getLastError, local.store),
        list: asAsync(local.store.list, local.store),
        get: asAsync(local.store.get, local.store),
        replaceCollectionItem: asAsync(local.store.replaceCollectionItem, local.store),
        deleteCollectionItem: asAsync(local.store.deleteCollectionItem, local.store)
      },
      customers: {
        listCustomers: asAsync(local.customers.listCustomers, local.customers),
        getCustomerById: asAsync(local.customers.getCustomerById, local.customers),
        createCustomer: asAsync(local.customers.createCustomer, local.customers),
        updateCustomer: asAsync(local.customers.updateCustomer, local.customers),
        upsertCustomer: asAsync(local.customers.upsertCustomer, local.customers),
        deleteCustomer: asAsync(local.customers.deleteCustomer, local.customers),
        restoreCustomer: asAsync(local.customers.restoreCustomer, local.customers),
        searchCustomers: asAsync(local.customers.searchCustomers, local.customers)
      },
      quotes: {
        listQuotes: asAsync(local.quotes.listQuotes, local.quotes),
        getQuoteById: asAsync(local.quotes.getQuoteById, local.quotes),
        createQuote: asAsync(local.quotes.createQuote, local.quotes),
        updateQuote: asAsync(local.quotes.updateQuote, local.quotes),
        upsertQuote: asAsync(local.quotes.upsertQuote, local.quotes),
        deleteQuote: asAsync(local.quotes.deleteQuote, local.quotes),
        duplicateQuote: asAsync(local.quotes.duplicateQuote, local.quotes),
        searchQuotes: asAsync(local.quotes.searchQuotes, local.quotes),
        filterQuotes: asAsync(local.quotes.filterQuotes, local.quotes)
      },
      settings: {
        getSetting: asAsync(local.settings.getSetting, local.settings),
        setSetting: asAsync(local.settings.setSetting, local.settings),
        getAllSettings: asAsync(local.settings.getAllSettings, local.settings),
        resetSettings: asAsync(local.settings.resetSettings, local.settings)
      }
    };
  }

  root.createAsyncLocalStorageAdapter = createAsyncLocalStorageAdapter;
})(typeof window !== 'undefined' ? window : globalThis);
