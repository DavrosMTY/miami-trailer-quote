'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const certification = require('./technical-capacity-certification-config');

const EXPECTED = Object.freeze({
  profileId: 'miami-trailer',
  productName: 'Miami Food Trailer Quote',
  appIdentifier: 'com.miamitrailer.quote',
  executableName: 'miami-trailer-quote.exe',
  version: certification.releaseVersion
});

function resolveLaunchMode(argv) {
  const modes = ['dev', 'release', 'installed'].filter(mode => argv.includes(`--${mode}`));
  if (modes.length !== 1) throw new Error(`Exactly one launch mode is required (dev, release, installed); received: ${modes.join(', ') || 'none'}`);
  return modes[0];
}

function forbiddenInstalledPath(executablePath, repoRoot) {
  const value = path.resolve(executablePath).toLowerCase();
  const root = path.resolve(repoRoot).toLowerCase();
  return value.startsWith(path.join(root, 'src-tauri', 'target', 'release').toLowerCase())
    || value.startsWith(path.join(root, 'dist').toLowerCase());
}

function getPowerShellFileVersion(executablePath) {
  const escaped = executablePath.replace(/'/g, "''");
  const output = execFileSync('powershell.exe', ['-NoProfile', '-Command',
    `$v=(Get-Item -LiteralPath '${escaped}').VersionInfo; [pscustomobject]@{FileVersion=$v.FileVersion;ProductVersion=$v.ProductVersion;ProductName=$v.ProductName}|ConvertTo-Json -Compress`
  ], { encoding: 'utf8', windowsHide: true });
  return JSON.parse(output);
}

function installedCandidates(env = process.env) {
  const roots = [env.LOCALAPPDATA, env.ProgramFiles, env['ProgramFiles(x86)']].filter(Boolean);
  const explicit = env.SMOKE_INSTALLED_EXE ? [env.SMOKE_INSTALLED_EXE] : [];
  const conventional = roots.flatMap(root => [
    path.join(root, 'Miami Food Trailer Quote', EXPECTED.executableName),
    path.join(root, 'Miami Trailer Quote', EXPECTED.executableName),
    path.join(root, EXPECTED.productName, EXPECTED.executableName)
  ]);
  return [...new Set([...explicit, ...conventional].map(item => path.resolve(item)))];
}

function resolveInstalledApplication({ repoRoot, env = process.env, expectedVersion = EXPECTED.version } = {}) {
  const candidates = installedCandidates(env);
  const executablePath = candidates.find(candidate => fs.existsSync(candidate));
  assert.ok(executablePath, `Installed ${EXPECTED.productName} executable not found. Checked: ${candidates.join('; ')}`);
  assert.strictEqual(forbiddenInstalledPath(executablePath, repoRoot), false,
    `Installed mode rejected release/dist executable: ${executablePath}`);
  const versionInfo = getPowerShellFileVersion(executablePath);
  const actualVersion = versionInfo.ProductVersion || versionInfo.FileVersion || '';
  assert.ok(actualVersion.startsWith(expectedVersion), `Installed version mismatch: expected ${expectedVersion}, found ${actualVersion || 'unknown'}`);
  if (versionInfo.ProductName) assert.strictEqual(versionInfo.ProductName, EXPECTED.productName, 'installed ProductName mismatch');
  return {
    executablePath,
    executableExists: true,
    executableVersion: actualVersion,
    productName: versionInfo.ProductName || EXPECTED.productName,
    profileId: EXPECTED.profileId,
    appIdentifier: EXPECTED.appIdentifier,
    launchMode: 'installed'
  };
}

function findQaInstaller(repoRoot, version = EXPECTED.version) {
  const releaseRoot = path.join(repoRoot, 'dist', 'releases', EXPECTED.profileId, version, 'qa');
  const inventoryPath = path.join(releaseRoot, 'artifact-inventory.json');
  assert.ok(fs.existsSync(inventoryPath), `Release inventory not found: ${inventoryPath}`);
  const inventory = JSON.parse(fs.readFileSync(inventoryPath, 'utf8'));
  const artifact = (inventory.artifacts || []).find(item => item.type === 'installer');
  assert.ok(artifact, 'QA release inventory contains no installer');
  const installerPath = path.resolve(releaseRoot, artifact.path);
  assert.ok(fs.existsSync(installerPath), `QA installer not found: ${installerPath}`);
  return installerPath;
}

function diagnose(repoRoot) {
  const result = {
    mode: 'installed',
    expected: EXPECTED,
    installerPath: null,
    installedApplication: null,
    processes: [],
    fixtureState: 'disabled', runtimeSupportAvailable: EXPECTED.version === certification.releaseVersion,
    qaDraftDetectable: 'requires UI/database inspection',
    blockers: []
  };
  try { result.installerPath = findQaInstaller(repoRoot); } catch (error) { result.blockers.push(error.message); }
  try { result.installedApplication = resolveInstalledApplication({ repoRoot }); } catch (error) { result.blockers.push(error.message); }
  try {
    const output = execFileSync('powershell.exe', ['-NoProfile', '-Command',
      `Get-Process -Name '${path.basename(EXPECTED.executableName, '.exe')}' -ErrorAction SilentlyContinue|Select-Object Id,Path,StartTime|ConvertTo-Json -Compress`
    ], { encoding: 'utf8', windowsHide: true }).trim();
    result.processes = output ? [].concat(JSON.parse(output)) : [];
  } catch (_) { result.processes = []; }
  return result;
}

if (require.main === module) {
  const repoRoot = path.resolve(__dirname, '..');
  const result = diagnose(repoRoot);
  console.log(JSON.stringify(result, null, 2));
  process.exitCode = result.blockers.length ? 1 : 0;
}

module.exports = {
  EXPECTED,
  diagnose,
  findQaInstaller,
  forbiddenInstalledPath,
  installedCandidates,
  resolveInstalledApplication,
  resolveLaunchMode
};
