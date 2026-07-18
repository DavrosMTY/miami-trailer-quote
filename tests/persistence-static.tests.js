const assert = require('assert');
const fs = require('fs');
const path = require('path');

const repoRoot = path.resolve(__dirname, '..');
const allowedFiles = new Set([
  path.normalize('www/index.html'),
  path.normalize('www/services/persistence/local-storage-repository.js'),
  path.normalize('scripts/tauri-cdp-smoke.js')
  ,path.normalize('scripts/tauri-sqlite-import-smoke.js')
  ,path.normalize('scripts/tauri-sqlite-activation-gate-smoke.js')
  ,path.normalize('scripts/tauri-sqlite-provider-active-smoke.js')
]);

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    return [full];
  });
}

const roots = ['www', 'tests', 'scripts'].map(dir => path.join(repoRoot, dir)).filter(fs.existsSync);
const storagePattern = /(?:localStorage|sessionStorage)\.(?:getItem|setItem|removeItem|clear)\s*\(/g;
const violations = [];

for (const root of roots) {
  for (const file of walk(root)) {
    if (!/\.(js|html)$/.test(file)) continue;
    const rel = path.normalize(path.relative(repoRoot, file));
    const text = fs.readFileSync(file, 'utf8');
    let match;
    while ((match = storagePattern.exec(text))) {
      if (!allowedFiles.has(rel)) violations.push(`${rel}: direct storage access at index ${match.index}`);
    }
  }
}

assert.deepStrictEqual(violations, []);
console.log('1 persistence static storage access check passed');
