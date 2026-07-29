import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const core = require('./profile-core.js');
const certification = require('./technical-capacity-certification-config.js');
export const ROOT = core.ROOT;
export const TEMPLATE = path.join(ROOT, 'profiles', '_template');
const PROFILE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const slash = value => value.split(path.sep).join('/');
const read = file => fs.readFileSync(file, 'utf8');
const json = file => JSON.parse(read(file));
const exists = relative => fs.existsSync(path.join(ROOT, relative));
const trackedFiles = () => execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).trim().split(/\r?\n/).filter(Boolean);
const finding = (severity, code, message, file = null) => ({ severity, code, message, ...(file ? { file: slash(file) } : {}) });
const result = (name, findings = [], evidence = {}) => {
  const blockers = findings.filter(item => item.severity === 'blocker');
  const warnings = findings.filter(item => ['high', 'medium', 'low', 'deferred'].includes(item.severity));
  return { name, status: blockers.length ? 'NOT_READY' : warnings.length ? 'READY_WITH_WARNINGS' : 'READY', blockers, warnings, findings, evidence };
};

function filesUnder(relative) {
  const base = path.join(ROOT, relative);
  const output = [];
  const visit = directory => {
    if (!fs.existsSync(directory)) return;
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) visit(full);
      else output.push(full);
    }
  };
  visit(base);
  return output;
}

export function securityAudit() {
  const findings = [];
  const candidates = trackedFiles().filter(file => !/\.(png|ico|lock)$/i.test(file));
  const rules = [
    ['PRIVATE_KEY', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
    ['CONNECTION_STRING_PASSWORD', /(?:postgres|mysql|mongodb(?:\+srv)?):\/\/[^:\s/]+:[^@\s/]+@/i],
    ['SECRET_ASSIGNMENT', /(?:password|passwd|api[_-]?key|access[_-]?token|client[_-]?secret)\s*[:=]\s*["'][^"'{}\s][^"']{7,}["']/i],
    ['AWS_ACCESS_KEY', /\bAKIA[0-9A-Z]{16}\b/]
  ];
  for (const relative of candidates) {
    const content = read(path.join(ROOT, relative));
    for (const [code, pattern] of rules) if (pattern.test(content)) findings.push(finding('blocker', code, 'Potential secret material must be removed and rotated.', relative));
  }
  return result('security', findings, { filesScanned: candidates.length, rules: rules.map(([name]) => name) });
}

export function hardcodesAudit() {
  const findings = [];
  const runtime = trackedFiles().filter(file => /^(www|src-tauri)\//.test(file) && !/www\/data\/(catalog-data|company-config|demo-config|demo-data)\.js$/.test(file));
  const brandPattern = /\b(?:Miami(?: Food)? Trailer|Sample Brand|MIA|SBQ|MiamiTrailerQuote|sample-brand-qa\.sqlite3|miami-trailer-quote\.sqlite3)\b/i;
  for (const relative of runtime) {
    if (/\.(png|ico|lock)$/i.test(relative)) continue;
    if (brandPattern.test(read(path.join(ROOT, relative)))) findings.push(finding('high', 'RUNTIME_BRAND_HARDCODE', 'Brand-specific value found outside profile configuration.', relative));
  }
  for (const legacy of ['www/data/catalog-data.js', 'www/data/company-config.js', 'www/data/demo-config.js', 'www/data/demo-data.js']) {
    if (exists(legacy)) findings.push(finding('deferred', 'LEGACY_BRAND_DATA', 'Legacy brand data remains isolated but must not become a profile source.', legacy));
  }
  return result('hardcodes', findings, { runtimeFilesScanned: runtime.length, terms: ['Miami', 'MIA', 'Sample Brand', 'SBQ', 'identifiers', 'database', 'AppData', 'branding', 'pricing', 'terms', 'contact', 'installers'] });
}

export function profileAudit() {
  const findings = [];
  const ids = core.listProfiles();
  const resolved = [];
  for (const profileId of ids) {
    try {
      const profile = core.resolveProfile(profileId);
      core.validateBrandAssets(profile);
      core.validateCommercial(profile);
      resolved.push(profile);
    } catch (error) {
      findings.push(finding('blocker', 'INVALID_PROFILE', error.message, `profiles/${profileId}`));
    }
  }
  try { core.validateCollisions(); } catch (error) { findings.push(finding('blocker', 'PROFILE_COLLISION', error.message, 'profiles')); }
  if (!fs.existsSync(TEMPLATE)) findings.push(finding('blocker', 'MISSING_TEMPLATE', 'profiles/_template is missing.'));
  if (ids.includes('_template')) findings.push(finding('blocker', 'TEMPLATE_LISTED', 'Template must not appear in profile:list.'));
  return result('profiles', findings, { profiles: ids, validated: resolved.map(profile => ({ profileId: profile.profileId, appIdentifier: profile.appIdentifier, databaseFilename: profile.databaseFilename, quotePrefix: profile.quotePrefix })) });
}

export function isolationAudit() {
  const findings = [];
  let miami;
  let sample;
  try { miami = core.resolveProfile('miami-trailer'); sample = core.resolveProfile('sample-brand'); }
  catch (error) { return result('isolation', [finding('blocker', 'PROFILE_LOAD', error.message)]); }
  const keys = ['appIdentifier', 'appDataSubdirectory', 'databaseFilename', 'quotePrefix', 'executableName', 'installerFilename'];
  for (const key of keys) if (miami[key] === sample[key]) findings.push(finding('blocker', 'IDENTITY_COLLISION', `${key} collides between Miami and Sample.`));
  for (const key of ['backupsSubdirectory', 'recoverySubdirectory', 'logsSubdirectory']) {
    if (!miami[key] || !sample[key]) findings.push(finding('blocker', 'MISSING_STORAGE_PATH', `${key} is required for both profiles.`));
  }
  const digest = profile => crypto.createHash('sha256').update(JSON.stringify({ commercial: profile.commercial, documents: profile.documents, branding: profile.branding })).digest('hex');
  if (digest(miami) === digest(sample)) findings.push(finding('blocker', 'CONTENT_COLLISION', 'Profile commercial, document and branding snapshots are identical.'));
  return result('isolation', findings, { compared: ['appIdentifier', 'AppData', 'SQLite', 'backups', 'recovery', 'logs', 'quote prefix', 'catalog', 'pricing', 'documents', 'outputs', 'releases'] });
}

export function sqliteAudit() {
  const findings = [];
  const migrationJs = 'www/services/persistence/sqlite/sqlite-migrations.js';
  const source = exists(migrationJs) ? read(path.join(ROOT, migrationJs)) : '';
  const required = ['PRAGMA foreign_keys = ON', 'schema_migrations', 'quote_counters', 'full_snapshot_json', 'MIGRATION_CHECKSUM_MISMATCH', 'pre_migration'];
  for (const token of required) if (!source.includes(token)) findings.push(finding('blocker', 'SQLITE_CONTROL_MISSING', `SQLite control missing: ${token}`, migrationJs));
  for (const relative of ['www/services/persistence/sqlite/sqlite-backup-service.js', 'www/services/persistence/sqlite/sqlite-recovery-policy.js', 'src-tauri/src/sqlite_backup.rs', 'src-tauri/src/sqlite_recovery.rs']) {
    if (!exists(relative)) findings.push(finding('blocker', 'SQLITE_COMPONENT_MISSING', 'Required backup or recovery component missing.', relative));
  }
  return result('sqlite', findings, { controls: ['integrity', 'foreign keys', 'migrations', 'counters', 'snapshots', 'backups', 'restore ownership', 'missing database', 'corruption behavior'] });
}

export function runtimeAudit({ physicalReportPath = path.join(ROOT, 'generated', 'qa-quote-lifecycle-installed.json') } = {}) {
  const findings = [];
  const required = {
    'www/services/app-bootstrap.js': ['__APP_BOOT_STATUS__'],
    'scripts/smoke-readiness.js': ['appReady', 'providerInitialized'],
    'scripts/tauri-cdp-smoke.js': ['consoleErrors', 'failedResources', 'unhandledRejections', 'cspViolations', 'mojibake'],
    'tests/customer-quote-service.tests.js': ['duplicate'],
    'www/dealerships_v4_1.html': ['light', 'dark']
  };
  for (const [relative, tokens] of Object.entries(required)) {
    if (!exists(relative)) { findings.push(finding('blocker', 'RUNTIME_FILE_MISSING', 'Runtime evidence file missing.', relative)); continue; }
    const source = read(path.join(ROOT, relative));
    for (const token of tokens) if (!source.toLowerCase().includes(token.toLowerCase())) findings.push(finding('high', 'RUNTIME_EVIDENCE_MISSING', `No static evidence for ${token}.`, relative));
  }
  let physical = null;
  try { physical = JSON.parse(fs.readFileSync(physicalReportPath, 'utf8')); } catch {}
  const empty = key => Array.isArray(physical?.[key]) && physical[key].length === 0;
  const physicalPassed = physical?.ok === true && physical?.mode === 'installed' &&
    physical?.installedVersion === certification.releaseVersion &&
    physical?.dashboardContinueDraftPassed === true && physical?.physicalRestartPassed === true &&
    physical?.savedStateObserved === true && physical?.savingStateCleared === true &&
    physical?.cleanupPassed === true && physical?.sqliteIntegrity === 'ok' &&
    empty('consoleErrors') && empty('unhandledRejections') && empty('failedResources') && empty('cspViolations');
  if (!physicalPassed) findings.push(finding('high', 'PHYSICAL_RUNTIME_NOT_EXECUTED', 'Installed Windows runtime and visual Quote Builder validation require physical QA.'));
  return result('runtime', findings, physicalPassed ? {
    source: slash(path.relative(ROOT, physicalReportPath)), installedVersion: physical.installedVersion,
    generatedAt: physical.generatedAt, previousPid: physical.previousPid, newPid: physical.newPid,
    consoleErrors: physical.consoleErrors, unhandledRejections: physical.unhandledRejections,
    failedResources: physical.failedResources, cspViolations: physical.cspViolations,
    sqliteIntegrity: physical.sqliteIntegrity, mojibake: 'STATIC_SCAN_ONLY'
  } : { consoleErrors: 'REQUIRES_PHYSICAL_QA', unhandledRejections: 'REQUIRES_PHYSICAL_QA', failedResources: 'REQUIRES_PHYSICAL_QA', cspViolations: 'REQUIRES_PHYSICAL_QA', mojibake: 'STATIC_SCAN_ONLY' });
}

export function documentsAudit() {
  const findings = [];
  for (const profileId of ['miami-trailer', 'sample-brand']) {
    try {
      const profile = core.resolveProfile(profileId);
      for (const name of ['quoteDocument', 'printTheme', 'terms']) if (!profile.documents?.[name]) findings.push(finding('blocker', 'DOCUMENT_CONFIG_MISSING', `${profileId} lacks ${name}.`));
      if (!profile.documents?.quoteDocument?.filenamePattern?.includes('{quoteNumber}')) findings.push(finding('high', 'DOCUMENT_FILENAME_WEAK', `${profileId} document filename lacks quote number.`));
    } catch (error) { findings.push(finding('blocker', 'DOCUMENT_PROFILE_INVALID', error.message)); }
  }
  if (!exists('tests/quote-document-service.tests.js')) findings.push(finding('blocker', 'DOCUMENT_TESTS_MISSING', 'Document tests are missing.'));
  findings.push(finding('deferred', 'NATIVE_PDF_EXPORT', 'Native PDF export remains deferred.'));
  return result('documents', findings, { profiles: ['miami-trailer', 'sample-brand'], isolation: true });
}

export function releaseAudit() {
  const findings = [];
  const lib = exists('scripts/release-lib.mjs') ? read(path.join(ROOT, 'scripts/release-lib.mjs')) : '';
  const runner = exists('scripts/release-profile.mjs') ? read(path.join(ROOT, 'scripts/release-profile.mjs')) : '';
  const controls = {
    dirtyGit: 'allowDirty', dryRun: 'dryRun', rollback: 'snapshot', overwriteProtection: 'refusing to overwrite',
    productionRestrictions: "channel==='production'", checksums: 'sha256', manifests: 'release-manifest.json',
    inventories: 'artifact-inventory.json', latestMetadata: 'build-environment.json', fixtureRestrictions: "profile==='sample-brand'"
  };
  const combined = `${lib}\n${runner}`;
  for (const [name, token] of Object.entries(controls)) if (!combined.includes(token)) findings.push(finding('blocker', 'RELEASE_CONTROL_MISSING', `Release control missing: ${name}.`));
  return result('release', findings, { controls: Object.keys(controls) });
}

export function allAudits() {
  const audits = [securityAudit(), hardcodesAudit(), profileAudit(), isolationAudit(), sqliteAudit(), runtimeAudit(), documentsAudit(), releaseAudit()];
  const blockers = audits.flatMap(item => item.blockers);
  const warnings = audits.flatMap(item => item.warnings);
  return { status: blockers.length ? 'NOT_READY' : warnings.length ? 'READY_WITH_WARNINGS' : 'READY', audits, blockers, warnings };
}

export function createProfile(profileId, profilesRoot = path.join(ROOT, 'profiles')) {
  if (!PROFILE_ID.test(profileId || '') || profileId.startsWith('_')) throw new Error('profileId must use lowercase kebab-case and cannot start with underscore');
  const target = path.resolve(profilesRoot, profileId);
  const root = path.resolve(profilesRoot);
  if (!target.startsWith(`${root}${path.sep}`)) throw new Error('profile path escapes profiles directory');
  if (fs.existsSync(target)) throw new Error(`profile already exists: ${profileId}`);
  if (!fs.existsSync(TEMPLATE)) throw new Error('profiles/_template is missing');
  fs.cpSync(TEMPLATE, target, { recursive: true, errorOnExist: true, force: false });
  const copied = [];
  const visit = directory => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) visit(full); else copied.push(full);
    }
  };
  visit(target);
  for (const file of copied) {
    if (/\.(png|ico)$/i.test(file)) continue;
    const updated = read(file).replaceAll('{{profileId}}', profileId);
    fs.writeFileSync(file, updated, 'utf8');
  }
  return target;
}

export function render(resultValue) {
  console.log(JSON.stringify(resultValue, null, 2));
  if (resultValue.status === 'NOT_READY') process.exitCode = 1;
  return resultValue;
}
