(function bootstrapModule(root) {
  'use strict';

  const status = {
    currentStep: 'pending',
    completedSteps: [],
    failedStep: null,
    errorCode: null,
    profileId: null,
    provider: null,
    ready: false
  };
  root.__APP_BOOT_STATUS__ = status;

  function complete(step) {
    status.currentStep = step;
    if (!status.completedSteps.includes(step)) status.completedSteps.push(step);
  }

  function errorCode(error) {
    const value = String(error?.code || error?.message || 'bootstrap_failed');
    return value.replace(/[^a-z0-9_-]+/gi, '_').toLowerCase().slice(0, 80) || 'bootstrap_failed';
  }

  function showFatal(error) {
    let panel = document.getElementById('appBootstrapError');
    if (!panel) {
      panel = document.createElement('section');
      panel.id = 'appBootstrapError';
      panel.setAttribute('role', 'alert');
      panel.style.cssText = 'position:fixed;inset:auto 24px 24px 24px;z-index:5000;padding:16px;border:2px solid #b03030;background:#fff;color:#531515;font:14px Segoe UI,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.3)';
      document.body.appendChild(panel);
    }
    panel.textContent = `Application startup failed (${status.errorCode}). Please restart the application or contact support.`;
    root.console.error('Application bootstrap failed:', error);
  }

  function bindOnce(element, eventName, key, listener) {
    if (!element || element.dataset[key] === '1') return false;
    element.addEventListener(eventName, listener);
    element.dataset[key] = '1';
    return true;
  }

  function registerNavigation() {
    document.querySelectorAll('.app-nav-btn[data-nav]').forEach(button => {
      bindOnce(button, 'click', 'appNavBound', () => root.navigateApp(button.dataset.nav));
    });
  }

  function registerCustomerUi() {
    const search = document.getElementById('customerSearch');
    bindOnce(search, 'input', 'customerUiBound', () => root.renderCustomersView());
  }

  function registerQuoteUi() {
    const mappings = [
      ['quoteSearch', 'input'],
      ['quoteStatusFilter', 'change'],
      ['quoteCustomerFilter', 'change'],
      ['quoteDateFrom', 'change'],
      ['quoteDateTo', 'change'],
      ['quoteSort', 'change']
    ];
    mappings.forEach(([id, eventName]) => {
      bindOnce(document.getElementById(id), eventName, 'quoteUiBound', () => root.renderQuotesView());
    });
    bindOnce(document.getElementById('quotesView'), 'click', 'guidedResumeBound', event => {
      const button = event.target.closest('[data-guided-resume]');
      if (button) root.guidedQuoteBuilder?.resumeGuidedDraft(button.dataset.guidedResume);
    });
  }

  async function run() {
    try {
      status.currentStep = 'dom-ready';
      if (document.readyState === 'loading') {
        await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
      }
      complete('dom-ready');

      status.currentStep = 'profile';
      status.profileId = root.appProfile?.profileId || null;
      if (!status.profileId) throw Object.assign(new Error('profile_unavailable'), { code: 'profile_unavailable' });
      complete('profile');

      status.currentStep = 'branding';
      root.brandingService?.applyBranding?.();
      complete('branding');

      status.currentStep = 'catalog-rules';
      if (!root.profileCatalogService || !root.profilePricingService || !root.businessRulesService) {
        throw Object.assign(new Error('catalog_services_unavailable'), { code: 'catalog_services_unavailable' });
      }
      complete('catalog-rules');

      status.currentStep = 'sqlite';
      root.appPersistenceReady = root.activePersistenceProvider.initialize();
      root.sqliteActivationPreparation = root.appPersistenceReady;
      const persistenceState = await root.appPersistenceReady;
      root.sqliteActivationDiagnostic = root.sqliteActivationCoordinator.getActivationDiagnostics();
      status.provider = root.activePersistenceProvider.getProvider()?.type || persistenceState?.provider || null;
      if (persistenceState?.ready === false || status.provider !== 'sqlite') {
        throw Object.assign(new Error(persistenceState?.reason || 'sqlite_not_active'), { code: 'sqlite_not_active' });
      }
      document.documentElement.dataset.persistenceReady = 'true';
      complete('sqlite');

      status.currentStep = 'services';
      if (!root.customerService || !root.quoteService) {
        throw Object.assign(new Error('workflow_services_unavailable'), { code: 'workflow_services_unavailable' });
      }
      complete('services');

      status.currentStep = 'qa-manual-certification';
      await root.manualCertificationRuntimeService?.initializeManualCertificationRuntime?.();
      status.qaManualCertification = root.manualCertificationRuntimeService?.getCertificationDiagnostics?.() || null;
      complete('qa-manual-certification');

      status.currentStep = 'navigation';
      registerNavigation();
      complete('navigation');

      status.currentStep = 'customer-ui';
      registerCustomerUi();
      complete('customer-ui');

      status.currentStep = 'quote-ui';
      registerQuoteUi();
      complete('quote-ui');

      status.currentStep = 'guided-quote-builder';
      if (root.appProfile?.quoteBuilder?.guidedMode) {
        if (!root.guidedQuoteBuilder) throw Object.assign(new Error('guided_quote_builder_unavailable'), { code:'guided_quote_builder_unavailable' });
        await root.guidedQuoteBuilder.initialize();
      }
      status.guidedQuoteBuilder = 'ready';
      complete('guided-quote-builder');

      status.currentStep = 'application';
      await root.init();
      complete('application');

      status.currentStep = 'ready';
      status.ready = true;
      complete('ready');
      document.documentElement.dataset.appReady = 'true';
      document.dispatchEvent(new CustomEvent('app:ready', { detail: { profileId: status.profileId, provider: status.provider } }));
      return status;
    } catch (error) {
      status.failedStep = status.currentStep;
      status.errorCode = errorCode(error);
      status.ready = false;
      document.documentElement.dataset.appReady = 'false';
      if (status.currentStep === 'sqlite') document.documentElement.dataset.persistenceReady = 'false';
      showFatal(error);
      throw error;
    }
  }

  root.appBootstrap = { run, registerNavigation, registerCustomerUi, registerQuoteUi };
  root.appBootstrapReady = run();
  root.appBootstrapReady.catch(() => {});
})(window);
