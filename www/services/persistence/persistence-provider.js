(function (root) {
  function createPersistenceProvider(options = {}) {
    if (typeof root.createLocalStoragePersistence !== 'function') {
      throw new Error('LocalStorage persistence repository is not loaded.');
    }
    return root.createLocalStoragePersistence(options);
  }

  const provider = createPersistenceProvider();

  root.createPersistenceProvider = createPersistenceProvider;
  root.persistenceProvider = provider;
})(typeof window !== 'undefined' ? window : globalThis);
