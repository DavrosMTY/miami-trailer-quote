'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const PROFILES = path.join(ROOT, 'profiles');
const SUPPORTED_SCHEMA_VERSION = 1;
const FEATURE_NAMES = Object.freeze(['dashboard','quotes','customers','leads','appointments','inventory','catalog','financing','floorPlan','profitCalculator','pdfExport','multilingual','updater','backups','demoMode']);
const SECRET_KEYS = /^(password|secret|token|api[_-]?key|private[_-]?key|client[_-]?secret|access[_-]?key)$/i;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const clone = value => value == null ? value : JSON.parse(JSON.stringify(value));
function safeObject(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype) throw new Error(`${label} must be a JSON object`);
  for (const key of Object.keys(value)) if (['__proto__','prototype','constructor'].includes(key)) throw new Error(`${label} contains unsafe key ${key}`);
  return value;
}
function mergeKnown(base, override, label = 'config') {
  safeObject(base, `${label} defaults`); safeObject(override, `${label} overrides`);
  const result = {};
  for (const key of new Set([...Object.keys(base), ...Object.keys(override)])) {
    if (['__proto__','prototype','constructor'].includes(key)) throw new Error(`${label} contains unsafe key ${key}`);
    const a = base[key], b = override[key];
    if (own(override, key) && b && typeof b === 'object' && !Array.isArray(b) && a && typeof a === 'object' && !Array.isArray(a)) result[key] = mergeKnown(a, b, `${label}.${key}`);
    else result[key] = clone(own(override, key) ? b : a); // arrays replace, never concatenate
  }
  return result;
}
function listProfiles() {
  return fs.readdirSync(PROFILES, { withFileTypes:true }).filter(x => x.isDirectory() && !x.name.startsWith('_')).map(x => x.name).sort();
}
function profileDirectory(profileId) {
  const production=path.join(PROFILES,profileId), fixture=path.join(PROFILES,'_fixtures',profileId);
  return fs.existsSync(production)?production:fs.existsSync(fixture)?fixture:null;
}
function assertSafeRelative(value, label, extension) {
  if (typeof value !== 'string' || !value || path.isAbsolute(value) || value.includes('..') || /[\\]/.test(value) || (extension && !value.endsWith(extension))) throw new Error(`${label} must be a safe relative ${extension || 'path'}`);
}
function scanSecrets(value, current = 'profile') {
  if (Array.isArray(value)) return value.flatMap((x, i) => scanSecrets(x, `${current}[${i}]`));
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, child]) => (SECRET_KEYS.test(key) ? [`${current}.${key}`] : []).concat(scanSecrets(child, `${current}.${key}`)));
}
function validateProfile(p) {
  safeObject(p, 'profile');
  const errors = [];
  const required = ['schemaVersion','profileId','companyId','companyName','productName','shortName','appIdentifier','installerName','appDataSubdirectory','databaseFilename','quotePrefix','defaultLocale','supportedLocales','currency','timezone','country','brandingConfig','businessRulesConfig','featuresConfig','contactConfig','assetsDirectory'];
  for (const key of required) if (!own(p,key) || p[key] === '') errors.push(`missing ${key}`);
  if (p.schemaVersion !== SUPPORTED_SCHEMA_VERSION) errors.push(p.schemaVersion > SUPPORTED_SCHEMA_VERSION ? 'future schemaVersion is not supported' : 'unsupported schemaVersion');
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.profileId || '')) errors.push('invalid profileId');
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.companyId || '')) errors.push('invalid companyId');
  if (!/^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9-]*){2,}$/.test(p.appIdentifier || '')) errors.push('invalid appIdentifier');
  if (!/^[A-Za-z0-9._-]+\.sqlite3$/.test(p.databaseFilename || '') || /[\/\\]|\.\./.test(p.databaseFilename || '')) errors.push('invalid databaseFilename');
  if (!/^[A-Za-z0-9._-]+$/.test(p.appDataSubdirectory || '') || p.appDataSubdirectory.includes('..')) errors.push('invalid appDataSubdirectory');
  if (!/^[A-Z0-9]{2,8}$/.test(p.quotePrefix || '')) errors.push('invalid quotePrefix');
  if (!/^[A-Z]{3}$/.test(p.currency || '')) errors.push('invalid currency');
  if (!/^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(p.defaultLocale || '') || !Array.isArray(p.supportedLocales) || !p.supportedLocales.includes(p.defaultLocale)) errors.push('invalid locales');
  if (!/^[A-Za-z_]+(?:\/[A-Za-z0-9_+-]+)+$/.test(p.timezone || '')) errors.push('invalid timezone');
  for (const key of ['brandingConfig','businessRulesConfig','featuresConfig','contactConfig']) { try { assertSafeRelative(p[key], key, '.json'); } catch (e) { errors.push(e.message); } }
  try { assertSafeRelative(p.assetsDirectory, 'assetsDirectory'); } catch (e) { errors.push(e.message); }
  for (const feature of FEATURE_NAMES) if (typeof p.features?.[feature] !== 'boolean') errors.push(`invalid feature flag ${feature}`);
  const hex=/^#[0-9a-f]{6}$/i;
  for(const key of ['primaryColor','secondaryColor','accentColor','backgroundColor','surfaceColor','textColor','mutedTextColor','dangerColor','successColor','warningColor','borderColor','sidebarBackground','sidebarText','headerBackground']) if(!hex.test(p.branding?.[key]||'')) errors.push(`invalid branding color ${key}`);
  for(const key of ['logo','logoCompact','logoDark','logoLight','appIcon','installerIcon']) { try{assertSafeRelative(p.branding?.[key],`branding.${key}`); if(!/\.(png|ico)$/i.test(p.branding[key])) errors.push(`unsafe branding asset extension ${key}`);}catch(e){errors.push(e.message)} }
  for(const key of ['companyDisplayName','shortDisplayName','tagline','welcomeTitle','welcomeMessage']) if(typeof p.branding?.[key]!=='string'||/[<>]/.test(p.branding[key])) errors.push(`unsafe branding text ${key}`);
  const secrets = scanSecrets(p); if (secrets.length) errors.push(`secret-like keys are forbidden: ${secrets.join(', ')}`);
  if (errors.length) throw new Error(`Invalid profile ${p.profileId || '<unknown>'}: ${errors.join('; ')}`);
  return p;
}
function loadDefaults() {
  const d = path.join(PROFILES, '_defaults');
  return {
    app: readJson(path.join(d,'app.defaults.json')),
    branding: readJson(path.join(d,'branding.defaults.json')),
    businessRules: readJson(path.join(d,'business-rules.defaults.json')),
    features: readJson(path.join(d,'features.defaults.json')),
    contact: readJson(path.join(d,'contact.defaults.json'))
  };
}
function loadRawProfile(profileId) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(profileId || '')) throw new Error('Invalid profile selection');
  const dir = profileDirectory(profileId); if (!dir) throw new Error(`Profile not found: ${profileId}`);
  const profile = readJson(path.join(dir,'profile.json'));
  const component = key => { assertSafeRelative(profile[key], key, '.json'); const file=path.resolve(dir,profile[key]); if (!file.startsWith(`${dir}${path.sep}`)) throw new Error(`${key} escapes profile directory`); if (!fs.existsSync(file)) throw new Error(`Missing referenced file: ${profile[key]}`); return readJson(file); };
  return { profile, branding:component('brandingConfig'), businessRules:component('businessRulesConfig'), features:component('featuresConfig'), contact:component('contactConfig') };
}
function mergeProfileWithDefaults(defaults, raw) {
  return mergeKnown(defaults.app, { ...raw.profile, branding:mergeKnown(defaults.branding,raw.branding,'branding'), businessRules:mergeKnown(defaults.businessRules,raw.businessRules,'businessRules'), features:mergeKnown(defaults.features,raw.features,'features'), contact:mergeKnown(defaults.contact,raw.contact,'contact') }, 'profile');
}
function deepFreeze(value) { if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.freeze(value); Object.values(value).forEach(deepFreeze); } return value; }
function resolveProfile(profileId) { return deepFreeze(validateProfile(mergeProfileWithDefaults(loadDefaults(), loadRawProfile(profileId)))); }
function validateBrandAssets(profile) {
  const dir=profileDirectory(profile.profileId); const diagnostics=[];
  for(const key of ['logo','logoCompact','logoDark','logoLight','appIcon','installerIcon']) {
    const rel=profile.branding[key]; assertSafeRelative(rel,`branding.${key}`);
    const file=path.resolve(dir,rel); if(!file.startsWith(`${dir}${path.sep}`)) throw new Error(`branding.${key} escapes profile directory`);
    if(!fs.existsSync(file)) throw new Error(`Missing branding asset: ${rel}`);
    const size=fs.statSync(file).size; if(size<32||size>5*1024*1024) throw new Error(`Invalid branding asset size: ${rel}`);
    diagnostics.push({key,relativePath:rel,size});
  }
  return diagnostics;
}
function validateCollisions(ids = listProfiles()) {
  const fields=['profileId','companyId','appIdentifier','databaseFilename','appDataSubdirectory','quotePrefix','installerName']; const seen={};
  for (const field of fields) seen[field]=new Map();
  for (const id of ids) { const p=resolveProfile(id); for (const field of fields) { const key=String(p[field]).toLowerCase(); if(seen[field].has(key)) throw new Error(`Profile collision: ${field}=${p[field]} (${seen[field].get(key)}, ${id})`); seen[field].set(key,id); } }
  return true;
}
module.exports={ROOT,PROFILES,SUPPORTED_SCHEMA_VERSION,FEATURE_NAMES,loadDefaults,loadRawProfile,mergeProfileWithDefaults,validateProfile,resolveProfile,deepFreeze,listProfiles,validateCollisions,scanSecrets,profileDirectory,validateBrandAssets};
