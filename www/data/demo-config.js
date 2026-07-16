(function (root) {
  const DEMO_MODE = false;
  const explicitDemoMode = DEMO_MODE === true || root.DEMO_MODE === true;

  const demoConfig = {
    enabled: explicitDemoMode,
    label: 'Demo Version',
    allowRealPersistence: false,
    allowExternalRequests: false,
    allowEmailSending: false,
    allowDestructiveActions: false,
    showDemoBanner: true
  };

  root.demoConfig = Object.assign({}, demoConfig, root.demoConfig || {});
  root.isDemoMode = function isDemoMode() {
    return root.demoConfig && root.demoConfig.enabled === true;
  };
  root.demoGuards = {
    canPersistRealData() {
      return !root.isDemoMode() || root.demoConfig.allowRealPersistence === true;
    },
    canUseExternalRequests() {
      return !root.isDemoMode() || root.demoConfig.allowExternalRequests === true;
    },
    canSendEmail() {
      return !root.isDemoMode() || root.demoConfig.allowEmailSending === true;
    },
    canRunDestructiveActions() {
      return !root.isDemoMode() || root.demoConfig.allowDestructiveActions === true;
    },
    message(action) {
      const label = root.demoConfig?.label || 'Demo Version';
      return `${label}: ${action} is disabled in demo mode.`;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
