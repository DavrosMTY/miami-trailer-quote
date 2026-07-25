import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const textExtensions = new Set(['.html', '.js', '.mjs', '.cjs', '.json', '.css', '.rs', '.toml', '.md', '.txt']);
const generatedRoots = ['generated', path.join('www', 'generated')];
const suspiciousPatterns = [
  ['double-encoded UTF-8', [0x00c3, 0x0192]],
  ['double-encoded UTF-8', [0x00c3, 0x201a]],
  ['double-encoded punctuation', [0x00c3, 0x00a2]],
  ['double-encoded emoji', [0x00c3, 0x00b0]],
  ['misdecoded punctuation', [0x00e2, 0x20ac]],
  ['misdecoded emoji', [0x00f0, 0x0178]],
  ['visible replacement sequence', [0x00ef, 0x00bf, 0x00bd]],
  ['Unicode replacement character', [0xfffd]]
].map(([label, points]) => [label, String.fromCodePoint(...points)]);

function walk(relativeDirectory) {
  const absoluteDirectory = path.join(root, relativeDirectory);
  if (!fs.existsSync(absoluteDirectory)) return [];
  return fs.readdirSync(absoluteDirectory, { withFileTypes: true }).flatMap(entry => {
    const relative = path.join(relativeDirectory, entry.name);
    return entry.isDirectory() ? walk(relative) : [relative];
  });
}

const tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' })
  .split(/\r?\n/)
  .filter(Boolean);
const files = [...new Set([...tracked, ...generatedRoots.flatMap(walk)])]
  .filter(file => textExtensions.has(path.extname(file).toLowerCase()))
  .sort();
const decoder = new TextDecoder('utf-8', { fatal: true });
const failures = [];

function location(text, index) {
  const line = text.slice(0, index).split(/\r?\n/).length;
  const lineStart = Math.max(text.lastIndexOf('\n', index - 1) + 1, 0);
  const lineEnd = text.indexOf('\n', index);
  const fragment = text.slice(lineStart, lineEnd < 0 ? undefined : lineEnd).trim().slice(0, 160);
  return { line, fragment };
}

for (const file of files) {
  const bytes = fs.readFileSync(path.join(root, file));
  let text;
  try {
    text = decoder.decode(bytes);
  } catch (error) {
    failures.push(`${file}: invalid UTF-8 (${error.message})`);
    continue;
  }
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    failures.push(`${file}: UTF-8 BOM is not allowed`);
  }
  for (const [label, pattern] of suspiciousPatterns) {
    const index = text.indexOf(pattern);
    if (index >= 0) {
      const finding = location(text, index);
      failures.push(`${file}:${finding.line}: ${label}; ${JSON.stringify(finding.fragment)}`);
    }
  }
}

if (failures.length) {
  console.error(`Text encoding check failed (${failures.length} finding${failures.length === 1 ? '' : 's'}):`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`Text encoding check passed: ${files.length} UTF-8 files, no BOM or mojibake.`);
