const assert = require('assert');
const fs = require('fs');
const path = require('path');

const repoRoot = path.resolve(__dirname, '..');
const wwwDir = path.join(repoRoot, 'www');
const indexPath = path.join(wwwDir, 'index.html');
const tauriConfigPath = path.join(repoRoot, 'src-tauri', 'tauri.conf.json');
const tauriCapabilitiesPath = path.join(repoRoot, 'src-tauri', 'capabilities', 'default.json');
const tauriSrcDir = path.join(repoRoot, 'src-tauri');

function read(file) {
  return fs.readFileSync(file, 'utf8');
}

function walkFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const fullPath = path.join(dir, entry.name);
    return entry.isDirectory() ? walkFiles(fullPath) : [fullPath];
  });
}

function assertFile(relativePath) {
  const fullPath = path.join(wwwDir, relativePath.replace(/\//g, path.sep));
  assert.ok(fs.existsSync(fullPath), `${relativePath} should exist`);
  return fullPath;
}

function testTauriConfig() {
  const config = JSON.parse(read(tauriConfigPath));
  assert.strictEqual(config.build.frontendDist, '../www');
  assert.ok(fs.existsSync(path.resolve(path.dirname(tauriConfigPath), config.build.frontendDist)));
  assert.strictEqual(config.app.windows.length, 1);
  assert.strictEqual(config.app.windows[0].label, 'main');
  assert.strictEqual(config.app.windows[0].create, false);
  assert.strictEqual(config.app.windows[0].url, 'index.html');
  assert.strictEqual(config.app.withGlobalTauri, true);
  assert.ok(config.app.security.csp.includes("default-src 'self'"));
  assert.ok(config.app.security.csp.includes("connect-src 'self' https://nominatim.openstreetmap.org"));
  assert.ok(!config.app.security.csp.includes('https://*'), 'CSP should not allow every HTTPS origin');
}

function testIndexReferences() {
  assert.ok(fs.existsSync(indexPath), 'www/index.html should exist');
  const html = read(indexPath);
  const scriptRefs = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map(match => match[1]);
  const documentWriteRefs = [...html.matchAll(/<script src="([^"]+)"/g)].map(match => match[1]);
  [...scriptRefs, ...documentWriteRefs].forEach(assertFile);

  const jsonRefs = [...html.matchAll(/loadJsonConfig\('([^']+\.json)'\)/g)].map(match => match[1]);
  assert.deepStrictEqual(jsonRefs.sort(), ['data/phase2-branches.json', 'data/phase2-rules.json']);
  jsonRefs.forEach(ref => {
    const fullPath = assertFile(ref);
    assert.doesNotThrow(() => JSON.parse(read(fullPath)), `${ref} should contain valid JSON`);
  });
}

function testNoLocalAbsoluteUrls() {
  const tauriFiles = walkFiles(tauriSrcDir).filter(file => {
    const normalized = file.replace(/\\/g, '/');
    return !normalized.includes('/target/') && /\.(rs|json|toml)$/.test(file);
  });
  const joined = tauriFiles.map(read).join('\n');
  assert.ok(!/file:\/\//i.test(joined), 'Tauri source/config should not hardcode file:// URLs');
  assert.ok(!/C:\\Development\\MiamiTrailerQuote/i.test(joined), 'Tauri source/config should not hardcode local absolute paths');
}

function testNoRuntimeFontCdn() {
  const html = read(indexPath);
  assert.ok(!/fonts\.googleapis\.com/i.test(html), 'Google Fonts CSS should not be loaded at runtime');
  assert.ok(!/fonts\.gstatic\.com/i.test(html), 'Google Fonts font files should not be loaded at runtime');
  assert.ok(!/<link[^>]+preconnect[^>]+google/i.test(html), 'Google font preconnects should not remain');
}

function testExternalLinkPermissionsAreScoped() {
  const html = read(indexPath);
  const capabilities = JSON.parse(read(tauriCapabilitiesPath));
  const permissions = capabilities.permissions || [];
  const openerPermission = permissions.find(permission => (
    permission && typeof permission === 'object' && permission.identifier === 'opener:allow-open-url'
  ));

  assert.ok(openerPermission, 'Tauri opener permission should be present');
  const allowedUrls = (openerPermission.allow || []).map(item => item.url).sort();
  assert.deepStrictEqual(allowedUrls, [
    'https://app.hubspot.com/**',
    'https://centralusdtapp45.epicorsaas.com/**',
    'https://lucid.app/**',
    'https://partner.clicklease.com/**',
    'https://www.google.com/maps/**'
  ]);
  assert.ok(!allowedUrls.some(url => /\*\*:\/\/|\:\/\/\*\*|https:\/\/\*\*/.test(url)), 'Opener permission should not allow arbitrary origins');
  assert.ok(html.includes('APPROVED_EXTERNAL_URL_PATTERNS'), 'Frontend should keep an allowlist before opening external URLs');
}

function testNoBroadNativePermissions() {
  const capabilities = read(tauriCapabilitiesPath);
  assert.ok(!/fs:|shell:|process:/i.test(capabilities), 'Desktop wrapper should not expose broad native capabilities');
}

testTauriConfig();
testIndexReferences();
testNoLocalAbsoluteUrls();
testNoRuntimeFontCdn();
testExternalLinkPermissionsAreScoped();
testNoBroadNativePermissions();

console.log('6 Tauri frontend smoke checks passed');
