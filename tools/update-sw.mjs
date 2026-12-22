// Refreshes the file list and version in docs/sw.js. Run after changing anything in /docs:
//   node tools/update-sw.mjs          (add --check to only verify)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const docs = fileURLToPath(new URL('../docs/', import.meta.url));
const files = fs.readdirSync(docs, { recursive: true, withFileTypes: true })
  .filter(f => f.isFile() && !['sw.js', '.nojekyll', '.DS_Store'].includes(f.name))
  .map(f => path.relative(docs, path.join(f.parentPath, f.name)).split(path.sep).join('/'))
  .filter(f => !f.startsWith('assets/svg/antiques/'))
  .sort();
const hash = crypto.createHash('sha256');
for (const f of files) {
  let data = fs.readFileSync(docs + f);
  if (/\.(js|css|html|svg|webmanifest)$/.test(f)) data = Buffer.from(data.toString('utf8').replace(/\r\n/g, '\n'));
  hash.update(f).update(data);
}
const block = `/* generated */\nconst VERSION = '${hash.digest('hex').slice(0, 12)}';\nconst FILES = [\n  './',\n${files.map(f => `  '${f}',`).join('\n')}\n];\n/* end generated */`;
const sw = fs.readFileSync(docs + 'sw.js', 'utf8').replace(/\r\n/g, '\n');
const next = sw.replace(/\/\* generated \*\/[\s\S]*\/\* end generated \*\//, () => block);
if (process.argv.includes('--check')) {
  if (next !== sw) { console.error('docs/sw.js is out of date. Run: node tools/update-sw.mjs'); process.exit(1); }
  console.log('docs/sw.js is up to date');
} else {
  fs.writeFileSync(docs + 'sw.js', next);
  console.log(`docs/sw.js: ${files.length} files`);
}
