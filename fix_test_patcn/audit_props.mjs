import fs from 'node:fs';
import path from 'node:path';

const SRC_DIR = path.resolve('src');

function walk(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walk(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

function countInterfaceMembers(content, startIdx) {
  let depth = 0;
  let started = false;
  let bodyStart = -1;
  let bodyEnd = -1;
  for (let i = startIdx; i < content.length; i++) {
    const ch = content[i];
    if (ch === '{') {
      if (!started) {
        started = true;
        bodyStart = i + 1;
      }
      depth++;
    } else if (ch === '}') {
      depth--;
      if (started && depth === 0) {
        bodyEnd = i;
        break;
      }
    }
  }
  if (bodyStart === -1 || bodyEnd === -1) return 0;
  const body = content.slice(bodyStart, bodyEnd);
  let nested = 0;
  let count = 0;
  const lines = body.split('\n');
  for (const rawLine of lines) {
    const line = rawLine.replace(/\/\/.*$/, '').trim();
    if (!line || line.startsWith('/*') || line.startsWith('*')) continue;
    if (nested === 0 && /^[a-zA-Z0-9_$'"]+\??\s*:/.test(line)) {
      count++;
    }
    for (const ch of line) {
      if (ch === '{' || ch === '(') nested++;
      else if (ch === '}' || ch === ')') nested = Math.max(0, nested - 1);
    }
  }
  return count;
}

const files = walk(SRC_DIR);
const propsInterfaces = [];
let filesWithTProp = 0;

for (const file of files) {
  const content = fs.readFileSync(file, 'utf8');
  const rel = path.relative(process.cwd(), file);

  const re = /(?:export\s+)?interface\s+([A-Za-z0-9_]*Props)\b[^{]*\{/g;
  let m;
  while ((m = re.exec(content)) !== null) {
    const name = m[1];
    const count = countInterfaceMembers(content, m.index + m[0].length - 1);
    propsInterfaces.push({ name, count, file: rel });
  }

  if (/\bt\s*\??\s*:\s*\(|(\{\s*[^}]*\bt\s*[:,=])|\bt=\{t\}/.test(content)) {
    if (!rel.endsWith('useTranslation.ts') && !rel.startsWith('src/locales')) {
      if (/\bt\s*\??\s*:\s*|\bt=\{t\}/.test(content)) {
        filesWithTProp++;
      }
    }
  }
}

propsInterfaces.sort((a, b) => b.count - a.count);

const ge20 = propsInterfaces.filter((p) => p.count >= 20);
const ge15 = propsInterfaces.filter((p) => p.count >= 15);

console.log(`Total *Props interfaces: ${propsInterfaces.length}`);
console.log(`>= 20 props: ${ge20.length}`);
console.log(`>= 15 props: ${ge15.length}`);
console.log(`Files mentioning t:/t={t}: ${filesWithTProp}`);
console.log('\nTop 25 *Props interfaces:');
for (const p of propsInterfaces.slice(0, 25)) {
  console.log(`  ${String(p.count).padStart(4)}  ${p.name} (${p.file})`);
}
console.log('\nContainer snapshot:');
const targets = ['AppModalsHostProps', 'AppModalsProps', 'HeaderProps', 'SidebarProps', 'EditorScreenProps', 'ReaderScreenProps', 'SettingsModalProps', 'PublishModalProps', 'EditorPaneProps'];
for (const t of targets) {
  const found = propsInterfaces.find((p) => p.name === t);
  console.log(`  ${t}: ${found ? `${found.count} (${found.file})` : 'not found'}`);
}
