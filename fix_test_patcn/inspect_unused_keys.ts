import fs from 'node:fs';
import path from 'node:path';
import { translations as uk } from '../src/locales/uk';

const ROOT = process.cwd();
function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (['node_modules', 'dist', '.git'].includes(e.name)) continue;
      walk(f, out);
    } else if ((e.name.endsWith('.ts') || e.name.endsWith('.tsx')) && !e.name.endsWith('.bak')) {
      out.push(f);
    }
  }
  return out;
}

const files = walk(path.join(ROOT, 'src')).filter(f => !f.includes(`${path.sep}locales${path.sep}`));
const allText = files.map(f => fs.readFileSync(f, 'utf8')).join('\n');

const dynamicMatches = [...allText.matchAll(/`([a-zA-Z0-9_-]+)\$\{/g)].map(m => m[1]);
const dynamicPrefixes = [...new Set(dynamicMatches)];
console.log('Dynamic prefixes:', dynamicPrefixes);

const unused: string[] = [];
for (const key of Object.keys(uk)) {
  if (dynamicPrefixes.some(p => key.startsWith(p))) continue;
  const re = new RegExp(`['"\`]${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"\`]`);
  if (!re.test(allText)) {
    unused.push(key);
  }
}
console.log('Unused count:', unused.length);
console.log(unused.join('\n'));
