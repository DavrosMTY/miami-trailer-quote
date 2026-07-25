# Profile-driven branding

Branding is resolved from shared defaults plus the selected profile, validated before build, frozen with the runtime profile, and applied only through `branding-service.js`.

The service publishes `getBranding`, `applyBranding`, `applyBrandingCssVariables`, `resolveBrandAsset` and `getBrandingDiagnostics`. UI text is assigned with `textContent`; assets are packaged local files. Existing navigation and components are unchanged.

Visual flags prepare later UI behavior: `showLogo`, `showTagline`, `showContact`, `showBranch` and `compactSidebarBranding`. They do not hide commercial modules.
