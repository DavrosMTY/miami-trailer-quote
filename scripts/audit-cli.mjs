import { securityAudit, hardcodesAudit, profileAudit, isolationAudit, sqliteAudit, runtimeAudit, documentsAudit, releaseAudit, allAudits, render } from './white-label-audit.mjs';

const commands = {
  security: securityAudit,
  hardcodes: hardcodesAudit,
  profile: profileAudit,
  isolation: isolationAudit,
  sqlite: sqliteAudit,
  runtime: runtimeAudit,
  documents: documentsAudit,
  release: releaseAudit,
  readiness: allAudits,
  all: allAudits
};
const command = process.argv[2];
if (!commands[command]) {
  console.error(`Usage: node scripts/audit-cli.mjs <${Object.keys(commands).join('|')}>`);
  process.exit(2);
}
render(commands[command]());
