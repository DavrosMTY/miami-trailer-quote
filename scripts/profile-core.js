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
const money = require('../www/services/persistence/sqlite/sqlite-money.js');
const buildIdentity = require('./build-identity.js');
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
  if (process.env.TECHNICAL_CAPACITY_QA_FIXTURE || process.env.QA_TEST_ONLY_MODE) throw new Error('profile validation rejects active QA fixtures and test-only modes');
  safeObject(p, 'profile');
  const errors = [];
  const required = ['schemaVersion','profileId','companyId','companyName','productName','shortName','appIdentifier','executableName','bundleName','installerName','installerFilename','appDataSubdirectory','databaseFilename','backupsSubdirectory','recoverySubdirectory','logsSubdirectory','updateChannelPlaceholder','quotePrefix','defaultLocale','supportedLocales','currency','timezone','country','brandingConfig','businessRulesConfig','featuresConfig','contactConfig','assetsDirectory','documentsConfig'];
  for (const key of required) if (!own(p,key) || p[key] === '') errors.push(`missing ${key}`);
  if (p.schemaVersion !== SUPPORTED_SCHEMA_VERSION) errors.push(p.schemaVersion > SUPPORTED_SCHEMA_VERSION ? 'future schemaVersion is not supported' : 'unsupported schemaVersion');
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.profileId || '')) errors.push('invalid profileId');
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.companyId || '')) errors.push('invalid companyId');
  if (!/^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9-]*){2,}$/.test(p.appIdentifier || '')) errors.push('invalid appIdentifier');
  if (!/^[A-Za-z0-9._-]+\.sqlite3$/.test(p.databaseFilename || '') || /[\/\\]|\.\./.test(p.databaseFilename || '')) errors.push('invalid databaseFilename');
  if (!/^[A-Za-z0-9._-]+$/.test(p.appDataSubdirectory || '') || p.appDataSubdirectory.includes('..')) errors.push('invalid appDataSubdirectory');
  for (const key of ['backupsSubdirectory','recoverySubdirectory','logsSubdirectory']) if (!/^[A-Za-z0-9._-]+$/.test(p[key] || '') || p[key].includes('..')) errors.push(`invalid ${key}`);
  try { buildIdentity.resolveBuildIdentity(p); } catch (error) { errors.push(error.message); }
  if (!/^[A-Z0-9]{2,8}$/.test(p.quotePrefix || '')) errors.push('invalid quotePrefix');
  if (!/^[A-Z]{3}$/.test(p.currency || '')) errors.push('invalid currency');
  if (!/^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(p.defaultLocale || '') || !Array.isArray(p.supportedLocales) || !p.supportedLocales.includes(p.defaultLocale)) errors.push('invalid locales');
  if (!/^[A-Za-z_]+(?:\/[A-Za-z0-9_+-]+)+$/.test(p.timezone || '')) errors.push('invalid timezone');
  for (const key of ['brandingConfig','businessRulesConfig','featuresConfig','contactConfig']) { try { assertSafeRelative(p[key], key, '.json'); } catch (e) { errors.push(e.message); } }
  for (const key of ['quoteDocument','printTheme','terms']) { try { assertSafeRelative(p.documentsConfig?.[key], `documentsConfig.${key}`, '.json'); } catch (e) { errors.push(e.message); } }
  try { assertSafeRelative(p.assetsDirectory, 'assetsDirectory'); } catch (e) { errors.push(e.message); }
  for (const feature of FEATURE_NAMES) if (typeof p.features?.[feature] !== 'boolean') errors.push(`invalid feature flag ${feature}`);
  const hex=/^#[0-9a-f]{6}$/i;
  for(const key of ['primaryColor','secondaryColor','accentColor','backgroundColor','surfaceColor','textColor','mutedTextColor','dangerColor','successColor','warningColor','borderColor','sidebarBackground','sidebarText','headerBackground']) if(!hex.test(p.branding?.[key]||'')) errors.push(`invalid branding color ${key}`);
  for(const key of ['logo','logoCompact','logoDark','logoLight','appIcon','installerIcon']) { try{assertSafeRelative(p.branding?.[key],`branding.${key}`); if(!/\.(png|ico)$/i.test(p.branding[key])) errors.push(`unsafe branding asset extension ${key}`);}catch(e){errors.push(e.message)} }
  for(const key of ['companyDisplayName','shortDisplayName','tagline','welcomeTitle','welcomeMessage']) if(typeof p.branding?.[key]!=='string'||/[<>]/.test(p.branding[key])) errors.push(`unsafe branding text ${key}`);
  if(p.documents?.quoteDocument?.documentSchemaVersion!==1||p.documents?.terms?.documentSchemaVersion!==1||p.documents?.printTheme?.schemaVersion!==1)errors.push('future or unsupported document schemaVersion');
  if(!/^[A-Za-z0-9._{}-]+\.pdf$/.test(p.documents?.quoteDocument?.filenamePattern||''))errors.push('invalid document filenamePattern');
  if(/https?:|data:|javascript:/i.test(JSON.stringify(p.documents||{})))errors.push('remote or executable document content');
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
    ,documents:{
      quoteDocument:readJson(path.join(d,'documents','quote-document.defaults.json')),
      printTheme:readJson(path.join(d,'documents','print-theme.defaults.json')),
      terms:readJson(path.join(d,'documents','terms.defaults.json'))
    }
  };
}
function loadRawProfile(profileId) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(profileId || '')) throw new Error('Invalid profile selection');
  const dir = profileDirectory(profileId); if (!dir) throw new Error(`Profile not found: ${profileId}`);
  const profile = readJson(path.join(dir,'profile.json'));
  const component = key => { assertSafeRelative(profile[key], key, '.json'); const file=path.resolve(dir,profile[key]); if (!file.startsWith(`${dir}${path.sep}`)) throw new Error(`${key} escapes profile directory`); if (!fs.existsSync(file)) throw new Error(`Missing referenced file: ${profile[key]}`); return readJson(file); };
  const commercial={};
  if(!profile.commercialConfig||typeof profile.commercialConfig!=='object') throw new Error('Missing commercialConfig');
  for(const [key,rel] of Object.entries(profile.commercialConfig)){assertSafeRelative(rel,`commercialConfig.${key}`,'.json');const file=path.resolve(dir,rel);if(!file.startsWith(`${dir}${path.sep}`))throw new Error(`commercialConfig.${key} escapes profile directory`);if(!fs.existsSync(file))throw new Error(`Missing commercial file: ${rel}`);commercial[key]=readJson(file)}
  const documents={};for(const [key,rel] of Object.entries(profile.documentsConfig||{})){assertSafeRelative(rel,`documentsConfig.${key}`,'.json');const file=path.resolve(dir,rel);if(!file.startsWith(`${dir}${path.sep}`))throw new Error(`documentsConfig.${key} escapes profile directory`);if(!fs.existsSync(file))throw new Error(`Missing document file: ${rel}`);documents[key]=readJson(file)}
  const technicalRules={schemaVersion:1,rulesVersion:'0.0.0',profileId,rules:[]};
  const technicalDir=path.join(dir,'technical-rules'),technicalFiles=fs.existsSync(technicalDir)?fs.readdirSync(technicalDir).filter(name=>name.endsWith('.json')).sort().map(name=>`technical-rules/${name}`):[];
  for(const rel of technicalFiles){assertSafeRelative(rel,'technicalRulesConfig','.json');const file=path.resolve(dir,rel);if(!file.startsWith(`${dir}${path.sep}`))throw new Error('technicalRulesConfig escapes profile directory');if(!fs.existsSync(file))throw new Error(`Missing technical rules file: ${rel}`);const doc=readJson(file);if(doc.schemaVersion!==1||doc.profileId!==profileId||!Array.isArray(doc.rules))throw new Error(`Invalid technical rules document: ${rel}`);technicalRules.rulesVersion=doc.rulesVersion||technicalRules.rulesVersion;technicalRules.rules.push(...doc.rules)}
  const capacityDir=path.join(dir,'technical-capacity'),technicalCapacity={schemaVersion:1,analysisVersion:'1.0.0',capacityRulesVersion:'0.0.0',profileId,packages:{electrical:[],gas:[],ventilation:[],plumbing:[]},trailers:[],calculationRules:{}};
  if(fs.existsSync(capacityDir))for(const name of fs.readdirSync(capacityDir).filter(x=>x.endsWith('.json')).sort()){const doc=readJson(path.join(capacityDir,name));if(doc.schemaVersion!==1||doc.profileId!==profileId)throw new Error(`Invalid technical capacity document: ${name}`);if(name==='technical-capacity.json')Object.assign(technicalCapacity,doc);else if(name==='trailer-capacities.json')technicalCapacity.trailers=doc.trailers||[];else if(name==='calculation-rules.json')technicalCapacity.calculationRules=doc;else if(doc.domain)technicalCapacity.packages[doc.domain]=doc.packages||[]}
  const registryFile=path.join(dir,'technical-data','registry-index.json'),technicalData=fs.existsSync(registryFile)?readJson(registryFile):{schemaVersion:1,profileId,records:[],sources:[],packageIds:[]};
  if(technicalData.schemaVersion!==1||technicalData.profileId!==profileId||!Array.isArray(technicalData.records)||!Array.isArray(technicalData.sources))throw new Error('Invalid technical data registry');
  return { profile, branding:component('brandingConfig'), businessRules:component('businessRulesConfig'), features:component('featuresConfig'), contact:component('contactConfig'), commercial,documents,technicalRules,technicalCapacity,technicalData };
}
function mergeProfileWithDefaults(defaults, raw) {
  const defaultDocuments=defaults.documents||{quoteDocument:{},printTheme:{},terms:{}},rawDocuments=raw.documents||{};
  return mergeKnown(defaults.app, { ...raw.profile, branding:mergeKnown(defaults.branding,raw.branding,'branding'), businessRules:mergeKnown(defaults.businessRules,raw.businessRules,'businessRules'), features:mergeKnown(defaults.features,raw.features,'features'), contact:mergeKnown(defaults.contact,raw.contact,'contact'), documents:{quoteDocument:mergeKnown(defaultDocuments.quoteDocument||{},rawDocuments.quoteDocument||{},'documents.quoteDocument'),printTheme:mergeKnown(defaultDocuments.printTheme||{},rawDocuments.printTheme||{},'documents.printTheme'),terms:mergeKnown(defaultDocuments.terms||{},rawDocuments.terms||{},'documents.terms')}, commercial:raw.commercial,technicalRules:raw.technicalRules,technicalCapacity:raw.technicalCapacity,technicalData:raw.technicalData }, 'profile');
}
function deepFreeze(value) { if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.freeze(value); Object.values(value).forEach(deepFreeze); } return value; }
function validateCommercial(p) {
  const c=p.commercial,errors=[];if(!c)throw new Error('Missing resolved commercial configuration');
  const docs=Object.values(c);for(const d of docs){if(d.schemaVersion!==1)errors.push('future or unsupported commercial schemaVersion');if(d.profileId!==p.profileId)errors.push('commercial profileId mismatch');if(d.currency!==p.currency)errors.push('commercial currency mismatch');if(scanSecrets(d).length)errors.push('secret-like key in commercial config');if(/<script|javascript:/i.test(JSON.stringify(d)))errors.push('executable commercial content')}
  const unique=(items,field,label)=>{const values=(items||[]).map(x=>x[field]);if(values.some(x=>typeof x!=='string'||!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(x)))errors.push(`invalid ${label}`);if(new Set(values.map(x=>x.toLowerCase())).size!==values.length)errors.push(`duplicate ${label}`)};
  unique(c.trailers.items,'id','trailer ID');unique(c.equipment.items,'id','equipment ID');unique(c.equipment.items,'sku','SKU');unique(c.categories.items,'id','category ID');unique(c.additionalFeatures.items,'id','feature ID');unique(c.fees.items,'id','fee ID');unique(c.discounts.items,'id','discount ID');
  const cats=new Set(c.categories.items.map(x=>x.id));for(const x of c.equipment.items){if(!cats.has(x.categoryId))errors.push(`missing category ${x.categoryId}`)}
  if(c.templates){
    if(!Array.isArray(c.templates.items)||c.templates.items.length>100)errors.push('invalid templates collection');
    const templateIds=new Set(),trailers=new Set(c.trailers.items.map(x=>x.id)),equipment=new Map(c.equipment.items.map(x=>[x.id,x]));
    for(const t of c.templates.items||[]){
      if(t?.schemaVersion!==1||t?.templateVersion!==1)errors.push(`unsupported template version ${t?.templateId||'<unknown>'}`);
      if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(t?.templateId||'')||templateIds.has(t.templateId))errors.push(`invalid or duplicate templateId ${t?.templateId||'<unknown>'}`);templateIds.add(t?.templateId);
      if(t?.profileId!==p.profileId)errors.push(`template profile mismatch ${t?.templateId}`);
      if(!Array.isArray(t?.equipmentItems)||t.equipmentItems.length>100)errors.push(`invalid template equipment ${t?.templateId}`);
      const itemIds=new Set();for(const item of t?.equipmentItems||[]){const catalogItem=equipment.get(item?.equipmentId);if(!catalogItem||catalogItem.active===false||itemIds.has(item.equipmentId))errors.push(`invalid template equipment reference ${item?.equipmentId}`);itemIds.add(item?.equipmentId);if(!Number.isInteger(item?.quantity)||item.quantity<1||item.quantity>Math.min(99,catalogItem?.maxQty||99))errors.push(`invalid template quantity ${item?.equipmentId}`);if(Object.hasOwn(item||{},'price')||Object.hasOwn(item||{},'unitPrice'))errors.push(`template price is forbidden ${t?.templateId}`)}
      for(const id of t?.recommendedTrailerIds||[])if(!trailers.has(id))errors.push(`invalid template trailer ${id}`);
      if(t?.active&&(!t.name||!t.shortDescription||!t.businessConcept||!t.source))errors.push(`incomplete active template ${t?.templateId}`);
      if(/<script|javascript:|__proto__|constructor|prototype/i.test(JSON.stringify(t)))errors.push(`unsafe template ${t?.templateId}`);
    }
  }
  const monetary=[...c.trailers.items.map(x=>x.basePrice),...c.equipment.items.map(x=>x.unitPrice),...c.additionalFeatures.items.map(x=>x.price),...c.fees.items.map(x=>x.amount),c.delivery.fixedFee].filter(x=>x!=null);
  for(const value of monetary){try{if(value<0)throw new Error();money.decimalToCents(value)}catch(_){errors.push(`invalid commercial money ${value}`)}}
  if(errors.length)throw new Error(`Invalid commercial config ${p.profileId}: ${[...new Set(errors)].join('; ')}`);
  return {catalogVersion:c.trailers.catalogVersion,trailers:c.trailers.items.length,equipment:c.equipment.items.length,currency:p.currency,businessRulesVersion:c.quoteRules.catalogVersion};
}
function validateTechnicalRules(p){
  const config=p.technicalRules||{rules:[]},errors=[],ids=new Set(),equipment=new Set(p.commercial.equipment.items.map(x=>x.id)),features=new Set(p.commercial.additionalFeatures.items.map(x=>x.id)),services=new Set(p.commercial.services.items.map(x=>x.id)),severities=new Set(['info','recommended','required','blocking-review']),behaviors=new Set(['suggest','auto-select','require-confirmation','block-ready']);
  if(config.rules.length>250)errors.push('too many technical rules');
  for(const rule of config.rules){if(!rule||rule.schemaVersion!==1||rule.profileId!==p.profileId||!/^[-a-z0-9.]{1,80}$/.test(rule.ruleId||'')||ids.has(rule.ruleId))errors.push(`invalid or duplicate technical rule ${rule?.ruleId||'<unknown>'}`);ids.add(rule?.ruleId);if(!severities.has(rule?.severity))errors.push(`invalid technical severity ${rule?.ruleId}`);if(!behaviors.has(rule?.behavior))errors.push(`invalid technical behavior ${rule?.ruleId}`);if((rule.conditions||[]).length>20||(rule.effects||[]).length>20||(rule.alternatives||[]).length>10)errors.push(`technical rule limit exceeded ${rule?.ruleId}`);if(/<script|javascript:|__proto__|constructor|prototype|\beval\b|\bFunction\b/i.test(JSON.stringify(rule)))errors.push(`unsafe technical rule ${rule?.ruleId}`);for(const effect of rule.effects||[]){const target=effect.targetItemId,kind=effect.targetType;if(target&&!((kind==='equipment'&&equipment.has(target))||(kind==='feature'&&features.has(target))||(kind==='service'&&services.has(target))||(kind==='system'&&equipment.has(target))))errors.push(`invalid technical reference ${target}`)}}
  const graph=new Map(config.rules.map(r=>[r.ruleId,(r.dependsOnRuleIds||[]).filter(id=>ids.has(id))])),visiting=new Set(),visited=new Set();function visit(id){if(visiting.has(id)){errors.push(`technical rule cycle ${id}`);return}if(visited.has(id))return;visiting.add(id);for(const next of graph.get(id)||[])visit(next);visiting.delete(id);visited.add(id)}for(const id of ids)visit(id);
  if(errors.length)throw new Error(`Invalid technical rules ${p.profileId}: ${[...new Set(errors)].join('; ')}`);return true;
}
function validateTechnicalCapacity(p){const c=p.technicalCapacity||{},errors=[];if(c.schemaVersion!==1||c.profileId!==p.profileId)errors.push('capacity profile mismatch');if((c.trailers||[]).length>100)errors.push('too many trailer capacities');if(/<script|javascript:|__proto__|constructor|prototype|\beval\b|\bFunction\b/i.test(JSON.stringify(c)))errors.push('unsafe technical capacity config');const ids=new Set();for(const list of Object.values(c.packages||{})){if(!Array.isArray(list)||list.length>100){errors.push('invalid capacity packages');continue}for(const item of list){if(!/^[-a-z0-9.]{1,80}$/.test(item?.packageId||'')||ids.has(item.packageId))errors.push('invalid or duplicate capacity package');ids.add(item?.packageId);if(item.capacity!=null&&(!Number.isFinite(item.capacity)||item.capacity<0||item.capacity>1e9))errors.push(`invalid package capacity ${item?.packageId}`)}}if(errors.length)throw new Error(`Invalid technical capacity ${p.profileId}: ${[...new Set(errors)].join('; ')}`);return true}
function resolveProfile(profileId) { const p=validateProfile(mergeProfileWithDefaults(loadDefaults(),loadRawProfile(profileId)));validateCommercial(p);validateTechnicalRules(p);validateTechnicalCapacity(p);return deepFreeze(p); }
function validateBrandAssets(profile) {
  const dir=profileDirectory(profile.profileId); const realDir=fs.realpathSync(dir); const diagnostics=[];
  for(const key of ['logo','logoCompact','logoDark','logoLight','appIcon','installerIcon']) {
    const rel=profile.branding[key]; assertSafeRelative(rel,`branding.${key}`);
    const file=path.resolve(dir,rel); if(!file.startsWith(`${dir}${path.sep}`)) throw new Error(`branding.${key} escapes profile directory`);
    if(!fs.existsSync(file)) throw new Error(`Missing branding asset: ${rel}`);
    const realFile=fs.realpathSync(file);if(!realFile.startsWith(`${realDir}${path.sep}`))throw new Error(`branding.${key} escapes profile directory through symlink`);
    const size=fs.statSync(file).size; if(size<32||size>5*1024*1024) throw new Error(`Invalid branding asset size: ${rel}`);
    diagnostics.push({key,relativePath:rel,size});
  }
  return diagnostics;
}
function validateCollisions(ids = listProfiles()) {
  const fields=['profileId','companyId','appIdentifier','productName','executableName','bundleName','installerName','installerFilename','databaseFilename','appDataSubdirectory','quotePrefix']; const seen={};
  for (const field of fields) seen[field]=new Map();
  for (const field of ['backupsSubdirectory','recoverySubdirectory','logsSubdirectory']) seen[field]=new Map();
  for (const id of ids) {
    const p=resolveProfile(id);
    for (const field of fields) { const key=String(p[field]).toLowerCase(); if(seen[field].has(key)) throw new Error(`Profile collision: ${field}=${p[field]} (${seen[field].get(key)}, ${id})`); seen[field].set(key,id); }
    for (const field of ['backupsSubdirectory','recoverySubdirectory','logsSubdirectory']) {
      const key=`${p.appDataSubdirectory}/${p[field]}`.toLowerCase();
      if(seen[field].has(key)) throw new Error(`Profile collision: ${field}=${key} (${seen[field].get(key)}, ${id})`);
      seen[field].set(key,id);
    }
  }
  return true;
}
module.exports={ROOT,PROFILES,SUPPORTED_SCHEMA_VERSION,FEATURE_NAMES,loadDefaults,loadRawProfile,mergeProfileWithDefaults,validateProfile,validateCommercial,validateTechnicalRules,validateTechnicalCapacity,resolveProfile,deepFreeze,listProfiles,validateCollisions,scanSecrets,profileDirectory,validateBrandAssets,resolveBuildIdentity:buildIdentity.resolveBuildIdentity,getStorageLayout:buildIdentity.getStorageLayout};
