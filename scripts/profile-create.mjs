import { createProfile } from './white-label-audit.mjs';

const args = process.argv.slice(2);
const index = args.indexOf('--profile');
if (index < 0 || !args[index + 1] || args.length !== 2) {
  console.error('Usage: npm run profile:create -- --profile <profileId>');
  process.exit(2);
}
try {
  const target = createProfile(args[index + 1]);
  console.log(`Profile draft created: ${target}`);
  console.log('Set a reviewed appIdentifier and replace every TODO placeholder before validation.');
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
