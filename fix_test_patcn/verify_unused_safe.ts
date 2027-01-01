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

const keepBecauseUsed = new Set(['loginRequired']); // we will wire loginRequired in Stage 1.4
const safeToRemove: string[] = [];
const maybeReferenced: string[] = [];

for (const key of Object.keys(uk)) {
  if (keepBecauseUsed.has(key)) continue;
  if (key.startsWith('audioPreset_') || key.startsWith('pkgDesc_') || key.startsWith('rewards')) continue;
  if (!allText.includes(key)) {
    safeToRemove.push(key);
  } else {
    // Check if it appears as an actual string literal
    const re = new RegExp(`['"\`]${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"\`]`);
    if (!re.test(allText)) {
      maybeReferenced.push(key);
    }
  }
}
console.log('Safe to remove (0 occurrences in src/):', safeToRemove.length);
console.log('Maybe referenced (substring match only):', maybeReferenced.length, maybeReferenced);
