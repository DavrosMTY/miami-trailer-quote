'use strict';
const path = require('path');
const RESERVED = /^(con|prn|aux|nul|clock\$|com[1-9]|lpt[1-9])$/i;
const CONTROL = /[\x00-\x1f\x7f]/;
const SAFE_COMPONENT = /^[A-Za-z0-9._-]+$/;

function assertWindowsName(value, label) {
  if (typeof value !== 'string' || !value || value.endsWith('.') || value.endsWith(' ') || CONTROL.test(value) || /[<>:"/\\|?*]/.test(value) || RESERVED.test(value)) {
    throw new Error(`invalid ${label}`);
  }
  return value;
}
function assertComponent(value, label) {
  assertWindowsName(value, label);
  if (!SAFE_COMPONENT.test(value) || value === '.' || value === '..' || path.isAbsolute(value)) throw new Error(`invalid ${label}`);
  return value;
}
function resolveBuildIdentity(profile, version = require('../package.json').version) {
  if (!profile || typeof profile !== 'object') throw new Error('profile required');
  if (!/^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9-]*){2,}$/.test(profile.appIdentifier || '')) throw new Error('invalid appIdentifier');
  const fields = ['productName','bundleName','installerName'];
  for (const field of fields) assertWindowsName(profile[field], field);
  for (const field of ['executableName','appDataSubdirectory','databaseFilename','backupsSubdirectory','recoverySubdirectory','logsSubdirectory']) assertComponent(profile[field], field);
  if (!profile.databaseFilename.endsWith('.sqlite3')) throw new Error('invalid databaseFilename');
  if (!/^[A-Za-z0-9._{}-]+\.exe$/.test(profile.installerFilename || '') || !profile.installerFilename.includes('{version}')) throw new Error('invalid installerFilename');
  const installerFilename = profile.installerFilename.replace('{version}', version);
  assertWindowsName(installerFilename, 'installerFilename');
  return Object.freeze({
    profileId:profile.profileId, companyId:profile.companyId, productName:profile.productName, shortName:profile.shortName,
    appIdentifier:profile.appIdentifier, executableName:profile.executableName, bundleName:profile.bundleName,
    installerName:profile.installerName, installerFilename, appDataSubdirectory:profile.appDataSubdirectory,
    databaseFilename:profile.databaseFilename, backupsSubdirectory:profile.backupsSubdirectory,
    recoverySubdirectory:profile.recoverySubdirectory, logsSubdirectory:profile.logsSubdirectory,
    updateChannelPlaceholder:profile.updateChannelPlaceholder, quotePrefix:profile.quotePrefix,
    shortcutName:profile.productName, uninstallDisplayName:profile.productName, version,
    icons:Object.freeze({app:profile.branding.appIcon,installer:profile.branding.installerIcon})
  });
}
function getStorageLayout(identity, appDataRoot = `$APPDATA/${identity.appIdentifier}`) {
  if (!identity?.profileId) throw new Error('validated build identity required');
  const join = value => `${appDataRoot}/${value}`;
  return Object.freeze({
    profileId:identity.profileId, appIdentifier:identity.appIdentifier, configuredAppDataSubdirectory:identity.appDataSubdirectory, appDataRoot,
    databasePath:join(identity.databaseFilename), backupsDirectory:join(identity.backupsSubdirectory),
    recoveryDirectory:join(identity.recoverySubdirectory), logsDirectory:join(identity.logsSubdirectory),
    tempDirectory:join('temp'), importDirectory:join('import'),
    manifestPath:join(`${identity.recoverySubdirectory}/installation.json`)
  });
}
module.exports={RESERVED,assertWindowsName,assertComponent,resolveBuildIdentity,getStorageLayout};
