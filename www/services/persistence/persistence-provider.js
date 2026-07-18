(function (root) {
  function createPersistenceProvider(options = {}) {
    if (typeof root.createAsyncLocalStorageAdapter !== 'function') {
      throw new Error('Async LocalStorage persistence adapter is not loaded.');
    }
    return root.createAsyncLocalStorageAdapter(options);
  }

  const provider = createPersistenceProvider();

  root.createPersistenceProvider = createPersistenceProvider;
  root.persistenceProvider = provider;
})(typeof window !== 'undefined' ? window : globalThis);
