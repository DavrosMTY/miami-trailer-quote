const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'www', 'index.html'), 'utf8');
const bootstrap = fs.readFileSync(path.join(root, 'www', 'services', 'app-bootstrap.js'), 'utf8');
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

assert.match(html, /<script src="services\/app-bootstrap\.js"><\/script>/);
assert.doesNotMatch(html, /window\.appPersistenceReady\s*=\s*window\.activePersistenceProvider\.initialize/);
assert.doesNotMatch(html, /class="app-nav-btn[^"]*"[^>]+onclick=/);
assert.match(bootstrap, /root\.__APP_BOOT_STATUS__\s*=\s*status/);
assert.match(bootstrap, /completedSteps/);
assert.match(bootstrap, /failedStep/);
assert.match(bootstrap, /errorCode/);
assert.match(bootstrap, /registerNavigation/);
assert.match(bootstrap, /dataset\[key\]\s*===\s*'1'/);
assert.match(bootstrap, /document\.documentElement\.dataset\.appReady\s*=\s*'true'/);
assert.match(bootstrap, /appBootstrapError/);
assert.match(bootstrap, /root\.customerService\s*\|\|\s*!root\.quoteService/);
assert.doesNotMatch(bootstrap, /quoteDocumentService/, 'document service must not block base UI bootstrap');
for (const name of [
  'app:smoke:interactive:dev',
  'app:smoke:interactive:release',
  'app:smoke:interactive:installed'
]) assert.ok(packageJson.scripts[name], `${name} should exist`);

console.log('13 application bootstrap checks passed');
