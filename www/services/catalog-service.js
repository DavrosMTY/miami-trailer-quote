(function () {
  const source = (window.isDemoMode?.() && window.demoData?.catalog)
    ? window.demoData.catalog
    : (window.profileCatalogService?.toLegacyCatalog() || {});
  const empty = [];

  function sortByDisplayOrder(items) {
    return [...(items || empty)].sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0) || String(a.name || '').localeCompare(String(b.name || '')));
  }

  function byId(items, id) {
    return (items || empty).find(item => item.id === id) || null;
  }

  function activeOnly(items) {
    return (items || empty).filter(item => item.active !== false);
  }

  function normalizeText(value) {
    return String(value || '').trim().toLowerCase();
  }

  function matchesQuery(item, query) {
    const q = normalizeText(query);
    if (!q) return true;
    return [item.id, item.name, item.description, item.categoryId]
      .some(value => normalizeText(value).includes(q));
  }

  function money(value) {
    return new Intl.NumberFormat('en-US', { style:'currency', currency: source.meta?.currency || 'USD' }).format(Number(value || 0));
  }

  function validateReferences() {
    const errors = [];
    const idsByCollection = {
      trailerSizes: new Set((source.trailerSizes || empty).map(item => item.id)),
      equipmentCategories: new Set((source.equipmentCategories || empty).map(item => item.id)),
      equipment: new Set((source.equipment || empty).map(item => item.id)),
      additionalFeatures: new Set((source.additionalFeatures || empty).map(item => item.id)),
      businessConcepts: new Set((source.businessConcepts || empty).map(item => item.id)),
      pricingRules: new Set((source.pricingRules || empty).map(item => item.id)),
      quoteTerms: new Set((source.quoteTerms || empty).map(item => item.id))
    };

    Object.entries(idsByCollection).forEach(([collection, ids]) => {
      const total = (source[collection] || empty).length;
      if (ids.size !== total) errors.push(`${collection} has duplicate IDs.`);
    });

    (source.equipment || empty).forEach(item => {
      if (!idsByCollection.equipmentCategories.has(item.categoryId)) errors.push(`${item.id} references missing category ${item.categoryId}.`);
      (item.dependencies || empty).forEach(id => {
        if (!idsByCollection.equipment.has(id)) errors.push(`${item.id} dependency missing: ${id}.`);
      });
      (item.incompatibleEquipmentIds || empty).forEach(id => {
        if (!idsByCollection.equipment.has(id)) errors.push(`${item.id} incompatibility missing: ${id}.`);
      });
    });

    (source.businessConcepts || empty).forEach(item => {
      (item.recommendedTrailerSizeIds || empty).forEach(id => {
        if (!idsByCollection.trailerSizes.has(id)) errors.push(`${item.id} references missing trailer size ${id}.`);
      });
      (item.recommendedEquipmentIds || empty).forEach(id => {
        if (!idsByCollection.equipment.has(id)) errors.push(`${item.id} references missing equipment ${id}.`);
      });
    });

    return { ok: errors.length === 0, errors };
  }

  const trailerService = {
    list(options = {}) {
      const items = options.activeOnly === false ? source.trailerSizes : activeOnly(source.trailerSizes);
      return sortByDisplayOrder(items).filter(item => matchesQuery(item, options.query));
    },
    getById(id) {
      return byId(source.trailerSizes, id);
    }
  };

  const equipmentService = {
    list(options = {}) {
      const items = options.activeOnly === false ? source.equipment : activeOnly(source.equipment);
      return sortByDisplayOrder(items)
        .filter(item => matchesQuery(item, options.query))
        .filter(item => !options.categoryId || item.categoryId === options.categoryId);
    },
    getById(id) {
      return byId(source.equipment, id);
    },
    listCategories(options = {}) {
      const items = options.activeOnly === false ? source.equipmentCategories : activeOnly(source.equipmentCategories);
      return sortByDisplayOrder(items).filter(item => matchesQuery(item, options.query));
    },
    getCategoryById(id) {
      return byId(source.equipmentCategories, id);
    },
    getRecommendedForConcept(conceptId) {
      const concept = conceptService.getById(conceptId);
      return (concept?.recommendedEquipmentIds || empty).map(id => equipmentService.getById(id)).filter(Boolean);
    }
  };

  const conceptService = {
    list(options = {}) {
      const items = options.activeOnly === false ? source.businessConcepts : activeOnly(source.businessConcepts);
      return sortByDisplayOrder(items).filter(item => matchesQuery(item, options.query));
    },
    getById(id) {
      return byId(source.businessConcepts, id);
    },
    getRecommendedTrailerSizes(conceptId) {
      const concept = conceptService.getById(conceptId);
      return (concept?.recommendedTrailerSizeIds || empty).map(id => trailerService.getById(id)).filter(Boolean);
    }
  };

  const catalogService = {
    getMeta() {
      return { ...(source.meta || {}) };
    },
    listTrailerSizes: trailerService.list,
    listBusinessConcepts: conceptService.list,
    listEquipmentCategories: equipmentService.listCategories,
    listEquipment: equipmentService.list,
    listAdditionalFeatures(options = {}) {
      const items = options.activeOnly === false ? source.additionalFeatures : activeOnly(source.additionalFeatures);
      return sortByDisplayOrder(items).filter(item => matchesQuery(item, options.query));
    },
    listPricingRules(options = {}) {
      const items = options.activeOnly === false ? source.pricingRules : activeOnly(source.pricingRules);
      return sortByDisplayOrder(items).filter(item => matchesQuery(item, options.query));
    },
    listQuoteTerms(options = {}) {
      const items = options.activeOnly === false ? source.quoteTerms : activeOnly(source.quoteTerms);
      return sortByDisplayOrder(items).filter(item => matchesQuery(item, options.query));
    },
    getCategoryName(categoryId) {
      return equipmentService.getCategoryById(categoryId)?.name || 'Uncategorized';
    },
    formatMoney: money,
    validateReferences
  };

  window.catalogService = catalogService;
  window.trailerService = trailerService;
  window.equipmentService = equipmentService;
  window.conceptService = conceptService;
})();
