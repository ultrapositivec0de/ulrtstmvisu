import fs from 'node:fs';
import path from 'node:path';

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

const files = walk(path.join(ROOT, 'src')).filter((f) => !f.includes(`${path.sep}locales${path.sep}`));
let updatedCount = 0;

for (const file of files) {
  let content = fs.readFileSync(file, 'utf8');
  if (!/t\??:\s*\(key:\s*any\)\s*=>\s*string/.test(content)) continue;

  const relToLocales = path.relative(path.dirname(file), path.join(ROOT, 'src', 'locales')).replace(/\\/g, '/');
  const importPath = relToLocales.startsWith('.') ? relToLocales : `./${relToLocales}`;

  content = content.replace(/t(\??):\s*\(key:\s*any\)\s*=>\s*string/g, 't$1: (key: TranslationKey) => string');

  if (!/\bTranslationKey\b/.test(content.split('\n').filter((l) => l.includes('import ')).join('\n'))) {
    // Check if there is already an import from locales
    const localesImportRe = new RegExp(`import\\s*\\{([^}]+)\\}\\s*from\\s*['"]${importPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`);
    if (localesImportRe.test(content)) {
      content = content.replace(localesImportRe, (m, inner) => {
        if (inner.includes('TranslationKey')) return m;
        return m.replace(inner, `${inner.trim()}, type TranslationKey `);
      });
    } else {
      // Insert after last top import
      const lines = content.split('\n');
      let lastImportIdx = -1;
      for (let i = 0; i < lines.length; i++) {
        if (/^\s*import\b/.test(lines[i])) {
          lastImportIdx = i;
          // Handle multiline import
          while (lastImportIdx < lines.length - 1 && !lines[lastImportIdx].includes(';') && !lines[lastImportIdx].includes(' from ')) {
            lastImportIdx++;
          }
          if (lines[lastImportIdx].includes('{') && !lines[lastImportIdx].includes('}')) {
            while (lastImportIdx < lines.length - 1 && !lines[lastImportIdx].includes('}')) {
              lastImportIdx++;
            }
          }
        } else if (lastImportIdx >= 0 && lines[i].trim() !== '' && !lines[i].startsWith('import')) {
          break;
        }
      }
      const importLine = `import type { TranslationKey } from '${importPath}';`;
      if (lastImportIdx >= 0) {
        lines.splice(lastImportIdx + 1, 0, importLine);
      } else {
        lines.unshift(importLine);
      }
      content = lines.join('\n');
    }
  }

  fs.writeFileSync(file, content, 'utf8');
  updatedCount++;
}

console.log(`Updated ${updatedCount} files with strict TranslationKey typing.`);
