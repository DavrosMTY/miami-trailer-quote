const assert = require('assert');
const { spawn, spawnSync } = require('child_process');
const http = require('http');
const path = require('path');
const { waitForAppReadiness } = require('./smoke-readiness.js');
const { resolveInstalledApplication, resolveLaunchMode } = require('./technical-capacity-installed.js');

const repoRoot = path.resolve(__dirname, '..');
const technicalCapacityRequested = process.argv.includes('--technical-capacity');
const mode = technicalCapacityRequested
  ? resolveLaunchMode(process.argv.slice(2))
  : process.argv.includes('--dev') ? 'dev' : process.argv.includes('--installed') ? 'installed' : 'release';
const installedMode = mode === 'installed';
const guidedMode = process.argv.includes('--guided');
const customerTrailerMode = process.argv.includes('--customer-trailer');
const equipmentMode = process.argv.includes('--equipment');
const pricingReviewMode = process.argv.includes('--pricing-review');
const templateMode = process.argv.includes('--templates');
const technicalRulesMode = process.argv.includes('--technical-rules');
const technicalCapacityMode = technicalCapacityRequested;
const port = Number(process.env.TAURI_CDP_PORT || (mode === 'dev' ? 9333 : 9334));
const exeArgIndex = process.argv.indexOf('--exe');
const explicitExe = exeArgIndex >= 0 && process.argv[exeArgIndex + 1]
  ? path.resolve(process.argv[exeArgIndex + 1])
  : null;
if (installedMode && explicitExe) throw new Error('--exe is not accepted in installed mode; resolve the NSIS installation instead');
const installedApplication = installedMode ? resolveInstalledApplication({ repoRoot }) : null;
const releaseExe = installedMode
  ? installedApplication.executablePath
  : explicitExe || path.join(repoRoot, 'src-tauri', 'target', 'release', 'miami-trailer-quote.exe');

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, res => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (error) {
          reject(error);
        }
      });
    });
    req.on('error', reject);
    req.setTimeout(2000, () => {
      req.destroy(new Error(`Timed out fetching ${url}`));
    });
  });
}

async function waitForTarget() {
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    try {
      const targets = await fetchJson(`http://127.0.0.1:${port}/json/list`);
      const page = targets.find(target => target.type === 'page' && target.webSocketDebuggerUrl);
      if (page) return page;
    } catch (_) {
      // The WebView debugger port opens after the app window is created.
    }
    await delay(500);
  }
  throw new Error(`No WebView CDP target found on port ${port}`);
}

function connectCdp(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map();
  const events = [];

  ws.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message || JSON.stringify(message.error)));
      else resolve(message.result || {});
      return;
    }
    if (message.method) events.push(message);
  };

  const ready = new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = () => reject(new Error('WebSocket connection failed'));
  });

  async function send(method, params = {}) {
    await ready;
    const messageId = ++id;
    ws.send(JSON.stringify({ id: messageId, method, params }));
    return new Promise((resolve, reject) => {
      pending.set(messageId, { resolve, reject });
      setTimeout(() => {
        if (!pending.has(messageId)) return;
        pending.delete(messageId);
        reject(new Error(`CDP command timed out: ${method}`));
      }, 10000);
    });
  }

  return { send, events, close: () => ws.close() };
}

async function evaluate(cdp, expression) {
  const result = await cdp.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.text || 'Runtime evaluation failed');
  }
  return result.result ? result.result.value : undefined;
}

function startApp() {
  assert.ok(require('fs').existsSync(releaseExe) || mode === 'dev', `Application executable not found: ${releaseExe}`);
  const env = {
    ...process.env,
    WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${port}`
  };
  if (mode === 'dev') {
    return spawn('cmd.exe', ['/c', 'npm.cmd', 'run', process.env.SMOKE_PROFILE === '1' ? 'app:dev:profile' : 'app:dev'], {
      cwd: repoRoot,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true
    });
  }
  return spawn(releaseExe, [], {
    cwd: repoRoot,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true
  });
}

async function main() {
  const child = startApp();
  let childOutput = '';
  child.stdout?.on('data', chunk => { childOutput += chunk.toString(); });
  child.stderr?.on('data', chunk => { childOutput += chunk.toString(); });

  let cdp;
  try {
    const readiness = await waitForAppReadiness({listTargets:()=>fetchJson(`http://127.0.0.1:${port}/json/list`),connect:connectCdp,evaluate,timeoutMs:60000});
    const target = readiness.target;
    cdp = readiness.client;
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await cdp.send('Page.enable');
    // The readiness gate already proves the main URL and initialized app.

    const url = await evaluate(cdp, 'location.href');
    assert.ok(/^http:\/\/tauri\.localhost\/?/.test(url), `Unexpected URL: ${url}`);

    const title = await evaluate(cdp, 'document.title');
    const readyState = await evaluate(cdp, 'document.readyState');
    const bootStatus = await evaluate(cdp, 'window.__APP_BOOT_STATUS__');
    assert.strictEqual(bootStatus.ready, true, `application bootstrap should complete: ${JSON.stringify(bootStatus)}`);
    assert.strictEqual(bootStatus.provider, 'sqlite', 'bootstrap should report SQLite');
    assert.strictEqual(bootStatus.failedStep, null, 'bootstrap should not report a failed step');
    const scripts = await evaluate(cdp, `[...document.scripts].map(s => s.getAttribute('src')).filter(Boolean)`);
    assert.ok(scripts.some(src => src.includes('services/customer-quote-service.js')), 'customer quote service script should load');
    assert.ok(scripts.some(src => src.includes('data/company-config.js')), 'company config data script should load');

    const navResult = await evaluate(cdp, `(async () => {
      const results = [];
      for (const button of document.querySelectorAll('.app-nav-btn[data-nav]')) {
        button.click();
        await new Promise(resolve => setTimeout(resolve, 150));
        results.push({
          nav: button.dataset.nav,
          active: button.classList.contains('active'),
          ariaCurrent: button.getAttribute('aria-current'),
          bound: button.dataset.appNavBound
        });
      }
      document.querySelector('.app-nav-btn[data-nav="dashboard"]')?.click();
      return { results, activeText: document.body.innerText.slice(0, 500) };
    })()`);
    assert.ok(navResult.results.length >= 8, 'all sidebar destinations should be exercised');
    navResult.results.forEach(item => {
      assert.strictEqual(item.active, true, `sidebar destination should become active: ${item.nav}`);
      assert.strictEqual(item.ariaCurrent, 'page', `sidebar destination should expose aria-current: ${item.nav}`);
      assert.strictEqual(item.bound, '1', `sidebar listener should be registered once: ${item.nav}`);
    });

    const textEncodingResult = await evaluate(cdp, `(() => {
      const text = [document.title, document.body.innerText].join('\\n');
      const patterns = [
        [0x00c3, 0x0192],
        [0x00c3, 0x201a],
        [0x00c3, 0x00a2],
        [0x00c3, 0x00b0],
        [0x00e2, 0x20ac],
        [0x00f0, 0x0178],
        [0x00ef, 0x00bf, 0x00bd]
      ].map(points => String.fromCodePoint(...points));
      return {
        mojibakeMatches: patterns.reduce((count, pattern) => count + text.split(pattern).length - 1, 0),
        replacementCharacters: text.split(String.fromCodePoint(0xfffd)).length - 1
      };
    })()`);
    assert.strictEqual(textEncodingResult.mojibakeMatches, 0, 'rendered UI should not contain mojibake');
    assert.strictEqual(textEncodingResult.replacementCharacters, 0, 'rendered UI should not contain replacement characters');

    const themeResult = await evaluate(cdp, `(async () => {
      const before = document.documentElement.getAttribute('data-theme') || '';
      const button = document.getElementById('themeToggleBtn');
      const inlineHandler = button ? button.getAttribute('onclick') : '';
      const toggleType = typeof window.toggleTheme;
      if (button) {
        button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
        await new Promise(resolve => requestAnimationFrame(resolve));
      }
      const after = document.documentElement.getAttribute('data-theme') || '';
      return { clicked: Boolean(button), before, after, inlineHandler, toggleType, ariaPressed: button ? button.getAttribute('aria-pressed') : null };
    })()`);
    assert.strictEqual(themeResult.clicked, true, 'theme toggle should be present');
    assert.notStrictEqual(themeResult.after, themeResult.before, `theme toggle should change data-theme: ${JSON.stringify(themeResult)}`);

    const persistenceResult = await evaluate(cdp, `(() => {
      const key = 'codex-tauri-smoke-' + Date.now();
      localStorage.setItem(key, JSON.stringify({ ok: true }));
      const ok = JSON.parse(localStorage.getItem(key)).ok === true;
      localStorage.removeItem(key);
      return { ok, keys: Object.keys(localStorage).length };
    })()`);
    assert.strictEqual(persistenceResult.ok, true, 'localStorage should round-trip data');

    const serviceResult = await evaluate(cdp, `(() => ({
      hasCustomerService: Boolean(window.customerService),
      hasQuoteService: Boolean(window.quoteService),
      hasFetchGeoSuggestions: typeof window.fetchGeoSuggestions === 'function',
      hasTauriOpener: Boolean(window.__TAURI__ && window.__TAURI__.opener),
      persistenceType: window.persistenceProvider?.type || null,
      activeProfile: window.appProfile?.profileId || null,
      profileProductName: window.appProfile?.productName || null,
      profileDatabaseFilename: window.appProfile?.databaseFilename || null,
      profileQuotePrefix: window.appProfile?.quotePrefix || null,
      profileFeatures: window.appProfile?.features || null,
      profileContact: window.appProfile?.contact || null
      ,brandingPrimary: getComputedStyle(document.documentElement).getPropertyValue('--brand-primary').trim()
      ,brandingCompany: window.brandingService?.getBranding().companyDisplayName || null
      ,brandingLogo: document.querySelector('[data-company-logo]')?.getAttribute('src') || null
      ,brandingDiagnostics: window.brandingService?.getBrandingDiagnostics() || []
      ,catalogDiagnostics: window.profileCatalogService?.getCatalogDiagnostics() || null
      ,catalogCategories: window.profileCatalogService?.listEquipmentCategories().length || 0
      ,catalogFirstTrailerPrice: window.profilePricingService?.getTrailerBasePrice(window.profileCatalogService?.listTrailers()[0]?.id) || null
      ,storageDiagnostics: window.profileStorage?.diagnostics || null
    }))()`);
    assert.strictEqual(serviceResult.hasCustomerService, true, 'customer service should be present');
    assert.strictEqual(serviceResult.hasQuoteService, true, 'quote service should be present');
    assert.strictEqual(serviceResult.persistenceType, 'sqlite', 'SQLite provider should be active');
    if (process.env.SMOKE_PROFILE === '1') {
      assert.strictEqual(serviceResult.activeProfile, process.env.SMOKE_EXPECTED_PROFILE || 'miami-trailer');
      assert.strictEqual(serviceResult.profileProductName, process.env.SMOKE_EXPECTED_PRODUCT || 'Miami Trailer Quote');
      assert.strictEqual(serviceResult.profileDatabaseFilename, process.env.SMOKE_EXPECTED_DATABASE || 'miami-trailer-quote.sqlite3');
      assert.strictEqual(serviceResult.profileQuotePrefix, process.env.SMOKE_EXPECTED_PREFIX || 'MIA');
      assert.strictEqual(serviceResult.profileFeatures.backups, true);
      if (process.env.SMOKE_EXPECT_BRANCHES !== '0') assert.ok(serviceResult.profileContact.branches.length);
    }
    if (process.env.SMOKE_BRANDING === '1') {
      assert.strictEqual(serviceResult.brandingCompany, 'Miami Food Trailer Company');
      assert.strictEqual(serviceResult.brandingPrimary.toLowerCase(), '#c1121f');
      assert.match(serviceResult.brandingLogo, /^generated\/brand-assets\/.+\.png$/);
    }
    if (process.env.SMOKE_CATALOG === '1') {
      assert.ok(serviceResult.catalogDiagnostics.trailers > 0);
      assert.ok(serviceResult.catalogDiagnostics.equipment > 0);
      assert.ok(serviceResult.catalogCategories > 0);
      assert.ok(serviceResult.catalogFirstTrailerPrice.cents > 0);
    }

    const servicePersistenceResult = await evaluate(cdp, `(async () => {
      const marker = 'CDP-' + Date.now();
      const customerResult = await window.customerService.save({
        firstName: 'Smoke',
        lastName: marker,
        businessName: 'Smoke Test ' + marker,
        email: marker.toLowerCase() + '@example.com',
        phone: '3055551212',
        zipCode: '33101'
      });
      const trailer = window.profileCatalogService?.listTrailers()[0];
      const catalogItemSnapshot = trailer ? window.profileCatalogService.createItemSnapshot(trailer, 1) : null;
      const quoteResult = await window.quoteService.save({
        customer: customerResult.customer,
        seller: 'CDP Smoke',
        calculationBreakdown: { finalTotal: 1234, downPayment: 234, remainingBalance: 1000 },
        finalTotal: 1234,
        downPayment: 234,
        remainingBalance: 1000,
        notes: marker,
        trailerConfiguration: { catalogItemSnapshot }
      }, { mode: 'Draft' });
      return {
        marker,
        customerOk: customerResult.ok,
        quoteOk: quoteResult.ok,
        customerId: customerResult.customer && customerResult.customer.id,
        quoteId: quoteResult.quote && quoteResult.quote.id,
        quoteNumber: quoteResult.quote && quoteResult.quote.quoteNumber,
        schemaVersion: quoteResult.quote && quoteResult.quote.schemaVersion,
        domainSchemaVersion: quoteResult.quote && quoteResult.quote.domainModel && quoteResult.quote.domainModel.schemaVersion,
        catalogItemSnapshot: quoteResult.quote && quoteResult.quote.trailerConfiguration && quoteResult.quote.trailerConfiguration.catalogItemSnapshot,
        storageKeys: Object.keys(localStorage).filter(key => key.includes('miami-trailer-quote'))
      };
    })()`);
    assert.strictEqual(servicePersistenceResult.customerOk, true, 'customer service should save through repository');
    assert.strictEqual(servicePersistenceResult.quoteOk, true, 'quote service should save through repository');
    assert.strictEqual(servicePersistenceResult.schemaVersion, 2, 'new saved quotes should include schemaVersion 2');
    assert.strictEqual(servicePersistenceResult.domainSchemaVersion, 2, 'new saved quotes should include domainModel schemaVersion 2');
    if (process.env.SMOKE_PROFILE === '1') assert.match(servicePersistenceResult.quoteNumber, new RegExp(`^${process.env.SMOKE_EXPECTED_PREFIX || 'MIA'}-\\d{4}-\\d{4}$`));

    const templateResult = templateMode ? await evaluate(cdp, `(async () => {
      window.__guidedUnhandledRejections=[];window.__guidedCspViolations=[];
      window.addEventListener('unhandledrejection',event=>window.__guidedUnhandledRejections.push(String(event.reason)));
      document.addEventListener('securitypolicyviolation',event=>window.__guidedCspViolations.push(event.violatedDirective));
      const eligible=async()=> (await window.quoteService.list({status:'Draft'})).filter(q=>q?.metadata?.builderMode==='guided'&&q.metadata.sourceProfileId===window.appProfile.profileId);
      const clickText=(selector,text)=>{const node=[...document.querySelectorAll(selector)].find(x=>x.textContent.includes(text));if(!node)throw new Error('Missing UI control: '+text);node.click();return node};
      for(const q of await eligible())if((q.customer?.firstName||'').startsWith('Template QA '))await window.quoteService.delete(q.id);
      await window.navigateApp('quote');await new Promise(r=>setTimeout(r,300));
      const draftCountBefore=(await eligible()).length,stateBefore=JSON.stringify(window.guidedQuoteBuilder.getState());
      document.getElementById('guidedStartTemplates').click();
      const search=document.getElementById('guidedTemplateSearch');search.value='Burgers & Fries';search.dispatchEvent(new Event('input',{bubbles:true}));
      clickText('[data-template-preview]','Preview');
      const previewVisible=!document.getElementById('guidedTemplatePreview').hidden;
      document.getElementById('guidedCancelTemplatePreview').click();
      const cancelPreviewUnchanged=JSON.stringify(window.guidedQuoteBuilder.getState())===stateBefore;
      clickText('[data-template-preview]','Preview');
      const draftCountAfterPreview=(await eligible()).length;
      document.getElementById('guidedApplyTemplate').click();await new Promise(r=>setTimeout(r,1300));
      let applied=window.guidedQuoteBuilder.getState(),applyQuoteNumber=applied.quoteNumber;
      const duplicateAfterApply=applied.equipment.items.length-new Set(applied.equipment.items.map(x=>x.equipmentId)).size;
      const firstTemplateId=applied.equipment.items[0].equipmentId;
      document.querySelector('[data-equipment-quantity="'+firstTemplateId+'"]').value='2';
      document.querySelector('[data-equipment-quantity="'+firstTemplateId+'"]').dispatchEvent(new Event('input',{bubbles:true}));
      const manualId='eq-serving-window';document.querySelector('[data-equipment-action="add"][data-equipment-id="'+manualId+'"]')?.click();
      window.guidedQuoteBuilder.goToGuidedStep('review');
      const customer=document.getElementById('guidedCustomerName');customer.value='Template QA '+Date.now();customer.dispatchEvent(new Event('input',{bubbles:true}));
      document.getElementById('guidedChangeTemplate').click();await new Promise(r=>setTimeout(r,100));
      const changeBeforeCancel=JSON.stringify(window.guidedQuoteBuilder.getState());document.querySelector('[data-template-dialog-cancel]').click();
      const cancelChangeUnchanged=JSON.stringify(window.guidedQuoteBuilder.getState())===changeBeforeCancel;
      document.getElementById('guidedChangeTemplate').click();search.value='Tacos';search.dispatchEvent(new Event('input',{bubbles:true}));clickText('[data-template-preview]','Preview');clickText('[data-template-submit]','Merge');await new Promise(r=>setTimeout(r,1300));
      const merged=window.guidedQuoteBuilder.getState(),mergePass=merged.template.templateId==='tacos',userAddedPreserved=merged.equipment.items.some(x=>x.equipmentId===manualId),userModifiedPreserved=merged.equipment.items.some(x=>x.equipmentId===firstTemplateId&&x.quantity===2);
      document.getElementById('guidedChangeTemplate').click();search.value='Wings';search.dispatchEvent(new Event('input',{bubbles:true}));clickText('[data-template-preview]','Preview');clickText('[data-template-submit]','Replace');await new Promise(r=>setTimeout(r,1300));
      const replaced=window.guidedQuoteBuilder.getState(),replacePass=replaced.template.templateId==='wings'&&replaced.equipment.items.some(x=>x.equipmentId===manualId);
      const metadataRestored=Boolean((await window.quoteService.getById(replaced.quoteId))?.metadata?.guidedState?.template?.templateId==='wings');
      document.getElementById('guidedRemoveTemplate').click();const removeBeforeCancel=JSON.stringify(window.guidedQuoteBuilder.getState());clickText('[data-remove-template]','Cancel');const cancelRemoveUnchanged=JSON.stringify(window.guidedQuoteBuilder.getState())===removeBeforeCancel;
      document.getElementById('guidedRemoveTemplate').click();clickText('[data-remove-template]','Remove Unchanged Template Items');await new Promise(r=>setTimeout(r,1300));const afterRemoveUnchanged=window.guidedQuoteBuilder.getState(),removeUnchangedPass=!afterRemoveUnchanged.template&&afterRemoveUnchanged.equipment.items.some(x=>x.equipmentId===manualId)&&afterRemoveUnchanged.equipment.items.some(x=>x.equipmentId===firstTemplateId&&x.quantity===2);
      window.guidedQuoteBuilder.showTemplatePreview('wings');document.getElementById('guidedApplyTemplate').click();await new Promise(r=>setTimeout(r,1300));window.guidedQuoteBuilder.goToGuidedStep('review');
      document.getElementById('guidedRemoveTemplate').click();clickText('[data-remove-template]','Keep Current Configuration');await new Promise(r=>setTimeout(r,1300));
      const removed=window.guidedQuoteBuilder.getState(),removeKeepPass=!removed.template&&removed.equipment.items.every(x=>x.origin==='user-added');
      await window.guidedQuoteBuilder.saveGuidedDraft();
      return {previewVisible,previewCreatedDraft:draftCountAfterPreview!==draftCountBefore,cancelPreviewUnchanged,duplicateEquipmentLines:duplicateAfterApply,quoteId:removed.quoteId,quoteNumber:removed.quoteNumber,sameQuoteNumberDuringOperations:removed.quoteNumber===applyQuoteNumber,userAddedPreserved,userModifiedPreserved,templateMetadataRestored:metadataRestored,changeTemplateMerge:mergePass,changeTemplateReplace:replacePass,removeKeepConfiguration:removeKeepPass,removeUnchangedItems:removeUnchangedPass,cancelChangeUnchanged,cancelRemoveUnchanged,templateTracking:replaced.template,customerId:removed.customer.customerId,consoleErrors:[],unhandledRejections:window.__guidedUnhandledRejections,cspViolations:window.__guidedCspViolations};
    })()`) : null;
    if(templateResult){
      assert.strictEqual(templateResult.previewVisible,true);assert.strictEqual(templateResult.previewCreatedDraft,false);assert.strictEqual(templateResult.cancelPreviewUnchanged,true);assert.strictEqual(templateResult.duplicateEquipmentLines,0);assert.strictEqual(templateResult.sameQuoteNumberDuringOperations,true);assert.strictEqual(templateResult.userAddedPreserved,true);assert.strictEqual(templateResult.userModifiedPreserved,true);assert.strictEqual(templateResult.templateMetadataRestored,true);assert.strictEqual(templateResult.changeTemplateMerge,true);assert.strictEqual(templateResult.changeTemplateReplace,true);assert.strictEqual(templateResult.removeKeepConfiguration,true);assert.strictEqual(templateResult.removeUnchangedItems,true);assert.strictEqual(templateResult.cancelChangeUnchanged,true);assert.strictEqual(templateResult.cancelRemoveUnchanged,true);
    }
    const guidedResult = guidedMode&&!templateMode ? await evaluate(cdp, `(async () => {
      window.__guidedUnhandledRejections = [];
      window.__guidedCspViolations = [];
      window.addEventListener('unhandledrejection', event => window.__guidedUnhandledRejections.push(String(event.reason)));
      document.addEventListener('securitypolicyviolation', event => window.__guidedCspViolations.push(event.violatedDirective));
      const customerTrailerMode = ${customerTrailerMode ? 'true' : 'false'};
      let seededCustomer = null;
      if (customerTrailerMode) {
        const staleQuotes = await window.quoteService.list({});
        for (const quote of staleQuotes.filter(item => /^(Guided QA |Existing Guided QA)/.test(item.customer?.firstName || ''))) await window.quoteService.delete(quote.id);
        const staleCustomers = await window.customerService.list({});
        for (const customer of staleCustomers.filter(item => /^(Guided QA |Existing Guided QA)/.test(item.firstName || ''))) await window.activePersistenceProvider.getProvider().customers.deleteCustomer(customer.id);
        const seeded = await window.customerService.save({firstName:'Existing Guided QA',businessName:'Existing QA Business',phone:'3055550199',email:'existing-guided-qa@example.com'});
        seededCustomer = seeded.customer;
      }
      await window.navigateApp('quote');
      const host = document.getElementById('guidedQuoteBuilder');
      let existingSelected = false;
      if (customerTrailerMode) {
        document.querySelector('[data-customer-mode="existing"]').click();
        const search = document.getElementById('guidedCustomerSearch');
        search.value = 'Existing Guided QA';
        search.dispatchEvent(new Event('input', { bubbles:true }));
        await new Promise(resolve => setTimeout(resolve, 700));
        document.querySelector('#guidedCustomerResults [data-customer-id]')?.click();
        await new Promise(resolve => setTimeout(resolve, 200));
        existingSelected = window.guidedQuoteBuilder.getState().customer.customerId === seededCustomer.id;
        document.querySelector('[data-customer-mode="new"]').click();
      }
      const customer = document.getElementById('guidedCustomerName');
      customer.value = 'Guided QA ' + Date.now();
      customer.dispatchEvent(new Event('input', { bubbles:true }));
      if (customerTrailerMode) {
        const business = document.getElementById('guidedBusinessName');
        business.value = 'Guided QA Business';
        business.dispatchEvent(new Event('input', { bubbles:true }));
      }
      document.getElementById('guidedContinue').click();
      let recommendationVisible = false;
      if (customerTrailerMode) {
        const concept = document.getElementById('guidedBusinessConcept');
        concept.value = concept.options[1]?.value || '';
        concept.dispatchEvent(new Event('change', { bubbles:true }));
        const team = document.getElementById('guidedTeamSize');
        team.value = '2';
        team.dispatchEvent(new Event('input', { bubbles:true }));
        recommendationVisible = !document.getElementById('guidedRecommendation').hidden;
      }
      document.querySelector('[data-trailer-id]')?.click();
      const trailerPrice = document.getElementById('guidedSummaryBase').textContent;
      document.getElementById('guidedContinue').click();
      let favoriteVisible=false,recentVisible=false;
      if (${equipmentMode ? 'true' : 'false'}) {
        document.querySelectorAll('[data-equipment-category]')[1]?.click();
        document.querySelector('[data-equipment-category="all"]')?.click();
        const search=document.getElementById('guidedEquipmentSearch');search.value='griddle';search.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(resolve=>setTimeout(resolve,500));document.getElementById('guidedEquipmentClear').click();
        const addIds=[...document.querySelectorAll('[data-equipment-action="add"]')].slice(0,3).map(button=>button.dataset.equipmentId);
        for(const id of addIds)document.querySelector('[data-equipment-action="add"][data-equipment-id="'+id+'"]')?.click();
        const quantity=document.querySelector('[data-equipment-quantity]');quantity.value='2';quantity.dispatchEvent(new Event('input',{bubbles:true}));
        const firstId=window.guidedQuoteBuilder.getState().equipment.items[0].equipmentId;
        document.querySelector('[data-equipment-action="favorite"][data-equipment-id="'+firstId+'"]')?.click();await new Promise(resolve=>setTimeout(resolve,200));
        document.querySelector('[data-equipment-category="favorites"]')?.click();favoriteVisible=Boolean(document.querySelector('[data-equipment-action][data-equipment-id="'+firstId+'"]'));
        document.querySelector('[data-equipment-category="recent"]')?.click();recentVisible=Boolean(document.querySelector('[data-equipment-action][data-equipment-id="'+firstId+'"]'));
      } else {
        document.querySelector('[data-equipment-action="add"]')?.click();
      }
      let technicalResult=null;
      if (${technicalRulesMode ? 'true' : 'false'}) {
        const beforePreview=JSON.stringify(window.guidedQuoteBuilder.getState().equipment.items),status=document.getElementById('guidedTechnicalStatus').textContent;
        document.getElementById('guidedTechnicalPreview').click();const previewVisible=!document.getElementById('guidedTechnicalDialog').hidden;
        document.getElementById('guidedTechnicalCancel').click();const cancelUnchanged=beforePreview===JSON.stringify(window.guidedQuoteBuilder.getState().equipment.items);
        document.getElementById('guidedTechnicalPreview').click();document.getElementById('guidedTechnicalApply').click();
        const applied=window.guidedQuoteBuilder.getState(),ids=applied.equipment.items.map(x=>x.equipmentId);
        technicalResult={status,previewVisible,cancelUnchanged,duplicateCount:ids.length-new Set(ids).size,priceSources:applied.equipment.items.filter(x=>x.origin==='technical-recommendation').map(x=>x.snapshot.technical.priceSource),blockingCount:applied.technicalSystems.blockingCount};
      }
      let capacityResult=null;
      if (${technicalCapacityMode ? 'true' : 'false'}) {
        const cards=[...document.querySelectorAll('.guided-capacity-card')],missingText=cards.map(x=>x.textContent).join(' '),unavailable=document.querySelector('.guided-capacity-unavailable'),apply=unavailable?.querySelector('button[disabled]'),review=unavailable?.querySelector('[data-capacity-review-later]');
        cards[0]?.querySelector('summary')?.click();review?.click();await new Promise(resolve=>setTimeout(resolve,200));
        const capacityState=window.guidedQuoteBuilder.getState().technicalCapacity;
        capacityResult={cards:cards.length,missingData:/Missing data:/i.test(missingText),confidence:cards.every(x=>/verified catalog|derived|profile estimate|incomplete|manual review/i.test(x.textContent)),fakePackageShown:Boolean(document.querySelector('[data-capacity-preview]')),unavailable:Boolean(unavailable),applyDisabled:Boolean(apply?.disabled),reviewLaterRestored:capacityState.pendingRecommendationIds.includes('analysis'),detailsVisible:Boolean(cards[0]?.querySelector('details')?.open),duplicatePackages:capacityState.selectedPackages.length-new Set(capacityState.selectedPackages.map(x=>x.packageId)).size};
      }
      document.getElementById('guidedContinue').click();
      const pricingText = document.getElementById('guidedPricingBreakdown').textContent;
      let pricingModes=[],previewModel=null;
      if (${pricingReviewMode ? 'true' : 'false'}) {
        const mode=document.getElementById('guidedAdjustmentMode'),value=document.getElementById('guidedAdjustmentValue'),apply=document.getElementById('guidedApplyAdjustment');
        for(const [id,amount] of [['percentage','-5'],['fixed','-750'],['final-price','35000']]){mode.value=id;mode.dispatchEvent(new Event('change',{bubbles:true}));value.value=amount;apply.click();pricingModes.push([id,window.guidedQuoteBuilder.getState().pricing.finalTotalCents]);}
      }
      document.getElementById('guidedContinue').click();
      document.getElementById('guidedReviewSave').click();
      await new Promise(resolve => setTimeout(resolve, 1200));
      const before = window.guidedQuoteBuilder.getState();
      if (${pricingReviewMode ? 'true' : 'false'}) previewModel=await window.quoteDocumentService.buildQuoteDocumentModel(before.quoteId);
      return {
        opened: host.classList.contains('is-open'),
        step: before.currentStep,
        quoteId: before.quoteId,
        quoteNumber: before.quoteNumber,
        saveStatus: before.saveStatus,
        pricingText,
        pricing:before.pricing,
        pricingModes,
        previewModel:previewModel&&{quoteNumber:previewModel.quoteNumber,total:previewModel.total,companyName:previewModel.branding.companyName},
        builderMode: (await window.quoteService.getById(before.quoteId))?.metadata?.builderMode,
        customerId: before.customer.customerId,
        customerName: before.customer.snapshot.firstName,
        trailerId: before.trailer.trailerId,
        trailerPrice,
        existingSelected,
        recommendationVisible,
        equipmentItems: before.equipment.items,
        equipmentSubtotalCents: before.equipment.subtotalCents,
        favoriteVisible,
        recentVisible,
        seededCustomerId: seededCustomer?.id || null,
        inlineHandlers: host.querySelectorAll('[onclick],[onchange],[onsubmit],[oninput]').length,
        provider: window.activePersistenceProvider.getProvider()?.type,
        consoleErrors: [],
        unhandledRejections: window.__guidedUnhandledRejections,
        cspViolations: window.__guidedCspViolations
        ,technicalResult
        ,capacityResult
      };
    })()`) : null;
    if (guidedResult) {
      assert.strictEqual(guidedResult.opened, true, 'New Quote should open Guided Builder');
      assert.strictEqual(guidedResult.step, 'review', 'guided navigation should reach Review');
      assert.match(guidedResult.quoteNumber, /^MIA-\d{4}-\d{4}$/, 'guided quote should use the Miami counter');
      assert.strictEqual(guidedResult.saveStatus, 'Saved', 'guided draft should save');
      assert.strictEqual(guidedResult.builderMode, 'guided', 'guided metadata should persist');
      assert.strictEqual(guidedResult.provider, 'sqlite', 'guided draft should use SQLite');
      assert.strictEqual(guidedResult.inlineHandlers, 0, 'guided controls should have no inline handlers');
      assert.match(guidedResult.pricingText, /total/i, 'pricing step should display a total');
      if (pricingReviewMode) {
        assert.deepStrictEqual(guidedResult.pricingModes.map(x=>x[0]),['percentage','fixed','final-price'],'all commercial adjustment modes should work through the UI');
        assert.strictEqual(guidedResult.pricing.finalTotalCents,3500000,'final-price adjustment should set the requested total');
        assert.strictEqual(guidedResult.previewModel.quoteNumber,guidedResult.quoteNumber,'preview should use the saved guided quote');
        assert.strictEqual(guidedResult.previewModel.companyName,'Miami Food Trailer','preview should use active profile branding');
      }
      if (customerTrailerMode) {
        assert.strictEqual(guidedResult.existingSelected, true, 'existing customer should be found and selected through UI');
        assert.strictEqual(guidedResult.recommendationVisible, true, 'profile recommendation should be visible');
        assert.ok(guidedResult.customerId, 'new customer should persist one customer ID');
        assert.ok(guidedResult.trailerId, 'trailer selection should persist');
        assert.match(guidedResult.trailerPrice, /\$/, 'base price should be shown');
      }
      if (equipmentMode) {
        assert.strictEqual(guidedResult.equipmentItems.filter(item=>item.origin!=='technical-recommendation').length, 3, 'three user equipment items should be selected');
        assert.strictEqual(guidedResult.equipmentItems[0].quantity, 2, 'equipment quantity should update');
        assert.ok(guidedResult.equipmentSubtotalCents > 0, 'equipment subtotal should be positive');
        assert.strictEqual(guidedResult.favoriteVisible, true, 'favorite category should retain selection');
        assert.strictEqual(guidedResult.recentVisible, true, 'recent category should retain selection');
      }
      if (technicalRulesMode) {
        assert.match(guidedResult.technicalResult.status,/Recommendations available|Review required|Blocking issue/,'technical status should be visible');
        assert.strictEqual(guidedResult.technicalResult.previewVisible,true,'technical preview should open');
        assert.strictEqual(guidedResult.technicalResult.cancelUnchanged,true,'technical preview cancel must not change quote');
        assert.strictEqual(guidedResult.technicalResult.duplicateCount,0,'technical apply must not duplicate items');
        assert.ok(guidedResult.technicalResult.priceSources.every(source=>source==='profilePricingService'),'technical prices must come from profile pricing service');
      }
      if (technicalCapacityMode) {
        assert.strictEqual(guidedResult.capacityResult.cards,6,'six capacity cards rendered');
        assert.strictEqual(guidedResult.capacityResult.missingData,true,'missing data rendered');
        assert.strictEqual(guidedResult.capacityResult.confidence,true,'capacity confidence rendered');
        assert.strictEqual(guidedResult.capacityResult.fakePackageShown,false,'fake package shown: false');
        assert.strictEqual(guidedResult.capacityResult.unavailable,true,'No compatible package available should render');
        assert.strictEqual(guidedResult.capacityResult.applyDisabled,true,'unavailable Apply disabled: true');
        assert.strictEqual(guidedResult.capacityResult.reviewLaterRestored,true,'Review Later should persist');
        assert.strictEqual(guidedResult.capacityResult.detailsVisible,true,'View Details should open');
        assert.strictEqual(guidedResult.capacityResult.duplicatePackages,0,'duplicate packages: 0');
      }
    }

    const documentResult = process.env.SMOKE_DOCUMENTS === '1' ? await evaluate(cdp, `(async () => {
      const model = await window.quoteDocumentService.buildQuoteDocumentModel('${servicePersistenceResult.quoteId}');
      const html = window.quoteDocumentService.renderQuoteDocument(model);
      return {
        profileId: model.profileId,
        companyName: model.branding.companyName,
        quoteNumber: model.quoteNumber,
        total: model.total,
        lineItems: model.lineItems.length,
        filename: window.quoteDocumentService.generateQuoteFilename(model),
        htmlLength: html.length,
        hasPrintCss: html.includes('@media print'),
        containsMiami: /Miami/i.test(html),
        replacementCharacters: html.split(String.fromCodePoint(0xfffd)).length - 1
      };
    })()`) : null;
    if (documentResult) {
      assert.strictEqual(documentResult.profileId, process.env.SMOKE_EXPECTED_PROFILE || 'miami-trailer');
      assert.match(documentResult.quoteNumber, new RegExp(`^${process.env.SMOKE_EXPECTED_PREFIX || 'MIA'}-`));
      assert.ok(documentResult.htmlLength > 1500);
      assert.strictEqual(documentResult.hasPrintCss, true);
      assert.strictEqual(documentResult.replacementCharacters, 0);
      if ((process.env.SMOKE_EXPECTED_PROFILE || 'miami-trailer') === 'sample-brand') assert.strictEqual(documentResult.containsMiami, false);
    }

    await cdp.send('Page.reload', { ignoreCache: true });
    await delay(2500);
    const serviceReloadResult = await evaluate(cdp, `(async () => {
      const quote = await window.quoteService.getById('${servicePersistenceResult.quoteId}');
      const customer = await window.customerService.getById('${servicePersistenceResult.customerId}');
      return {
        hasQuote: Boolean(quote),
        hasCustomer: Boolean(customer),
        quoteNotes: quote && quote.notes,
        catalogItemSnapshot: quote && quote.trailerConfiguration && quote.trailerConfiguration.catalogItemSnapshot,
        storageKeys: Object.keys(localStorage).filter(key => key.includes('miami-trailer-quote'))
      };
    })()`);
    assert.strictEqual(serviceReloadResult.hasQuote, true, 'saved quote should survive reload');
    assert.strictEqual(serviceReloadResult.hasCustomer, true, 'saved customer should survive reload');
    assert.strictEqual(serviceReloadResult.quoteNotes, servicePersistenceResult.marker, 'saved quote data should match after reload');
    if (process.env.SMOKE_CATALOG === '1') {
      assert.strictEqual(servicePersistenceResult.catalogItemSnapshot.sourceProfile, process.env.SMOKE_EXPECTED_PROFILE || 'miami-trailer');
      assert.deepStrictEqual(serviceReloadResult.catalogItemSnapshot, servicePersistenceResult.catalogItemSnapshot);
    }
    const guidedReloadResult = guidedResult ? await evaluate(cdp, `(async () => {
      await window.navigateApp('quotes');
      const continueButton = document.querySelector('[data-guided-resume="${guidedResult.quoteId}"]');
      continueButton?.click();
      await new Promise(resolve => setTimeout(resolve, 300));
      const resumed = window.guidedQuoteBuilder.getState();
      document.getElementById('guidedAdvanced')?.click();
      await new Promise(resolve => setTimeout(resolve, 900));
      const advancedOpened = !document.getElementById('guidedQuoteBuilder').classList.contains('is-open');
      const quote = await window.quoteService.getById('${guidedResult.quoteId}');
      const compatible = {customerId:quote?.customer?.id||quote?.customerId||null,customerName:quote?.customer?.firstName||'',trailerId:quote?.trailerConfiguration?.id||null,basePrice:quote?.trailerConfiguration?.basePrice||0};
      const deleted = await window.quoteService.delete('${guidedResult.quoteId}');
      const customerDeleted = quote?.customer?.id ? await window.activePersistenceProvider.getProvider().customers.deleteCustomer(quote.customer.id) : {ok:true};
      const seededDeleted = '${guidedResult.seededCustomerId || ''}' ? await window.activePersistenceProvider.getProvider().customers.deleteCustomer('${guidedResult.seededCustomerId || ''}') : {ok:true};
      return {continuePresent:Boolean(continueButton),quoteNumber:resumed.quoteNumber,currentStep:resumed.currentStep,resumedCustomerId:resumed.customer.customerId,resumedTrailerId:resumed.trailer.trailerId,resumedEquipment:resumed.equipment.items,reviewLaterRestored:resumed.technicalCapacity?.pendingRecommendationIds?.includes('analysis')||false,advancedOpened,compatible:{...compatible,equipment:quote?.equipment||[]},deleted:deleted.ok,customerDeleted:customerDeleted.ok,seededDeleted:seededDeleted.ok,unhandledRejections:window.__guidedUnhandledRejections||[],cspViolations:window.__guidedCspViolations||[]};
    })()`) : null;
    if (guidedReloadResult) {
      assert.strictEqual(guidedReloadResult.continuePresent, true, 'quote list should show Continue');
      assert.strictEqual(guidedReloadResult.quoteNumber, guidedResult.quoteNumber, 'resume should keep the quote number');
      assert.strictEqual(guidedReloadResult.currentStep, 'review', 'resume should restore the previous step');
      assert.strictEqual(guidedReloadResult.advancedOpened, true, 'Advanced Builder fallback should open');
      assert.strictEqual(guidedReloadResult.resumedCustomerId, guidedResult.customerId, 'customer ID should restore');
      assert.strictEqual(guidedReloadResult.resumedTrailerId, guidedResult.trailerId, 'trailer ID should restore');
      assert.strictEqual(guidedReloadResult.compatible.customerId, guidedResult.customerId, 'Advanced-compatible quote should retain customer');
      assert.strictEqual(guidedReloadResult.compatible.trailerId, guidedResult.trailerId, 'Advanced-compatible quote should retain trailer');
      if (technicalCapacityMode) assert.strictEqual(guidedReloadResult.reviewLaterRestored,true,'Review Later restored: true');
      if (equipmentMode) {
        assert.deepStrictEqual(guidedReloadResult.resumedEquipment.map(x=>[x.equipmentId,x.quantity,x.unitPriceCents]),guidedResult.equipmentItems.map(x=>[x.equipmentId,x.quantity,x.unitPriceCents]),'equipment snapshots should restore');
        assert.strictEqual(guidedReloadResult.compatible.equipment.length,guidedResult.equipmentItems.length,'Advanced-compatible quote should retain equipment');
      }
      assert.strictEqual(guidedReloadResult.deleted, true, 'guided QA quote should be cleaned up');
      assert.deepStrictEqual(guidedReloadResult.unhandledRejections, [], 'unhandled rejections should be zero');
      assert.deepStrictEqual(guidedReloadResult.cspViolations, [], 'CSP violations should be zero');
    }
    const templateReloadResult=templateResult?await evaluate(cdp,`(async()=>{await window.navigateApp('quote');await new Promise(r=>setTimeout(r,500));const continueVisible=!document.getElementById('guidedContinueDraft').hidden;document.getElementById('guidedContinueDraft').click();const choice=document.querySelector('[data-continue-draft="${templateResult.quoteId}"]');choice?.click();await new Promise(r=>setTimeout(r,700));const resumed=window.guidedQuoteBuilder.getState(),sameQuoteNumber=resumed.quoteNumber==='${templateResult.quoteNumber}',configurationRestored=!resumed.template&&resumed.equipment.items.length>0;window.guidedQuoteBuilder.goToGuidedStep('review');document.getElementById('guidedAdvanced').click();await new Promise(r=>setTimeout(r,900));const advancedOpened=!document.getElementById('guidedQuoteBuilder').classList.contains('is-open'),quote=await window.quoteService.getById('${templateResult.quoteId}'),deleted=await window.quoteService.delete('${templateResult.quoteId}'),customerDeleted=quote?.customer?.id?await window.activePersistenceProvider.getProvider().customers.deleteCustomer(quote.customer.id):{ok:true};return{continueVisible,choiceVisible:Boolean(choice),sameQuoteNumber,configurationRestored,advancedOpened,deleted:deleted.ok,customerDeleted:customerDeleted.ok,processRestarted:false}})()`):null;
    if(templateReloadResult){assert.strictEqual(templateReloadResult.continueVisible,true);assert.strictEqual(templateReloadResult.choiceVisible,true);assert.strictEqual(templateReloadResult.sameQuoteNumber,true);assert.strictEqual(templateReloadResult.configurationRestored,true);assert.strictEqual(templateReloadResult.advancedOpened,true);assert.strictEqual(templateReloadResult.deleted,true)}
    const serviceCleanupResult = await evaluate(cdp, `(async () => {
      const quoteDeleted = await window.quoteService.delete('${servicePersistenceResult.quoteId}');
      const customerDeleted = await (window.persistenceProvider?.customers?.deleteCustomer('${servicePersistenceResult.customerId}') || Promise.resolve({ ok: false }));
      return { quoteDeleted: Boolean(quoteDeleted.ok), customerDeleted: Boolean(customerDeleted.ok) };
    })()`);

    const jsonFetchResult = await evaluate(cdp, `Promise.all([
      fetch('data/phase2-branches.json').then(r => r.ok),
      fetch('data/phase2-rules.json').then(r => r.ok)
    ])`);
    assert.deepStrictEqual(jsonFetchResult, [true, true], 'local JSON files should fetch');

    await cdp.send('Network.emulateNetworkConditions', {
      offline: true,
      latency: 0,
      downloadThroughput: 0,
      uploadThroughput: 0
    });
    await delay(500);
    const offlineResult = await evaluate(cdp, `(() => {
      const key = 'codex-tauri-offline-' + Date.now();
      localStorage.setItem(key, 'ok');
      const stored = localStorage.getItem(key) === 'ok';
      localStorage.removeItem(key);
      const canNavigate = Boolean(document.body && document.body.innerText.length > 100);
      return { stored, canNavigate, online: navigator.onLine };
    })()`);
    assert.strictEqual(offlineResult.stored, true, 'localStorage should work while offline');
    assert.strictEqual(offlineResult.canNavigate, true, 'UI should remain rendered while offline');
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1
    });

    const failures = cdp.events
      .filter(event => event.method === 'Network.loadingFailed')
      .map(event => event.params)
      .filter(item => item.type !== 'Other' && !item.canceled);
    const consoleEvents = cdp.events
      .filter(event => event.method === 'Runtime.consoleAPICalled')
      .map(event => ({
        type: event.params.type,
        text: (event.params.args || []).map(arg => arg.value || arg.description || '').join(' ')
      }));
    const errors = consoleEvents.filter(item => ['error', 'assert'].includes(item.type));

    const report = {
      mode,
      launchMode: mode,
      installedApplication,
      url,
      title,
      readyState,
      bootStatus,
      scripts,
      navResult,
      textEncodingResult,
      themeResult,
      persistenceResult,
      serviceResult,
      servicePersistenceResult,
      documentResult,
      serviceReloadResult,
      guidedResult,
      guidedReloadResult,
      templateResult,
      templateReloadResult,
      serviceCleanupResult,
      jsonFetchResult,
      offlineResult,
      failedResources: failures.map(item => ({
        type: item.type,
        errorText: item.errorText,
        canceled: item.canceled
      })),
      consoleErrors: errors,
      unhandledRejections: guidedReloadResult?.unhandledRejections || [],
      cspViolations: guidedReloadResult?.cspViolations || [],
      childOutputTail: childOutput.slice(-2000)
    };

    console.log(JSON.stringify(report, null, 2));
    if (errors.length) {
      throw new Error(`Console errors detected: ${errors.map(item => item.text).join('; ')}`);
    }
  } finally {
    cdp?.close();
    if (child.pid) {
      spawnSync('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } else if (!child.killed) {
      child.kill();
    }
  }
}

main().catch(error => {
  console.error(error.stack || error.message);
  process.exit(1);
});
