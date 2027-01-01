import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { translations as uk } from '../src/locales/uk';
import { translations as en } from '../src/locales/en';
import { translations as es } from '../src/locales/es';
import { translations as ko } from '../src/locales/ko';

const ROOT = process.cwd();

function walkSrc(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (['node_modules', 'dist', '.git', 'chunks'].includes(entry.name)) continue;
      walkSrc(full, out);
    } else if ((entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) && !entry.name.endsWith('.bak')) {
      out.push(full);
    }
  }
  return out;
}

const allSrcFiles = walkSrc(path.join(ROOT, 'src'));
const prodFiles = allSrcFiles.filter(
  (f) => !f.includes(`${path.sep}__tests__${path.sep}`) && !f.endsWith('.test.ts') && !f.endsWith('.test.tsx'),
);

console.log('====================================================');
console.log('1. LOCALE & ORTHOGRAPHY ("ПРОПИСИ") DEEP AUDIT');
console.log('====================================================');

const locales: Record<string, Record<string, string>> = { uk, en, es, ko };
const ukKeys = Object.keys(uk);
console.log(`Total keys in uk.ts: ${ukKeys.length}`);

// 1a. Placeholder parity {var}
const placeholderRegex = /\{([a-zA-Z0-9_]+)\}/g;
function extractPlaceholders(str: string): string[] {
  const found = new Set<string>();
  let m: RegExpExecArray | null;
  const re = new RegExp(placeholderRegex);
  while ((m = re.exec(str)) !== null) found.add(m[1]);
  return [...found].sort();
}

const placeholderMismatches: Array<{ key: string; lang: string; expected: string[]; actual: string[] }> = [];
for (const key of ukKeys) {
  const base = extractPlaceholders(uk[key as keyof typeof uk]);
  for (const lang of ['en', 'es', 'ko']) {
    const val = locales[lang][key] ?? '';
    const actual = extractPlaceholders(val);
    if (JSON.stringify(base) !== JSON.stringify(actual)) {
      placeholderMismatches.push({ key, lang, expected: base, actual });
    }
  }
}
console.log(`\nPlaceholder {var} mismatches across locales: ${placeholderMismatches.length}`);
for (const m of placeholderMismatches) {
  console.log(`  - [${m.key}] (${m.lang}): uk={${m.expected.join(',')}} vs ${m.lang}={${m.actual.join(',')}}`);
}

// 1b. Mixed Cyrillic + Latin homoglyph inside single word (e.g., c, o, a, e, i, p, x inside Cyrillic word)
const mixedScriptIssues: Array<{ lang: string; key: string; token: string; value: string }> = [];
for (const [lang, dict] of Object.entries(locales)) {
  for (const [key, val] of Object.entries(dict)) {
    const words = val.split(/\s+/);
    for (const w of words) {
      const cleaned = w.replace(/\{[^}]+\}/g, '').replace(/[^\p{L}\p{N}-]/gu, '');
      if (!cleaned) continue;
      const hasCyr = /[А-Яа-яІіЇїЄєҐґ]/.test(cleaned);
      const hasLat = /[A-Za-z]/.test(cleaned);
      if (hasCyr && hasLat) {
        mixedScriptIssues.push({ lang, key, token: cleaned, value: val });
      }
    }
  }
}
console.log(`\nMixed Cyrillic+Latin single tokens (potential homoglyph typos): ${mixedScriptIssues.length}`);
for (const item of mixedScriptIssues) {
  console.log(`  - [${item.lang}:${item.key}] token="${item.token}" in "${item.value}"`);
}

// 1c. Identical uk === en strings (potential untranslated keys)
const allowSameUkEn = new Set([
  'themeCyan', 'fontSans', 'fontSerif', 'fontMono', 'rewardsSP', 'rewards50',
  'github', 'h1', 'h2', 'h3', 'clearfix', 'auto', 'neon', 'pixel',
  'appAgentPlaceholder', 'usernamePlaceholder', 'curationVpLabel',
  'modeMarkdown', 'readerThemeOled', 'audioPreset_cherry-blue_name',
  'audioPreset_cyber-neon_name', 'audioPreset_geiger-tick_name',
]);
const identicalUkEn: Array<{ key: string; value: string }> = [];
for (const key of ukKeys) {
  const u = uk[key as keyof typeof uk];
  const e = en[key as keyof typeof en];
  if (u === e && !allowSameUkEn.has(key)) {
    identicalUkEn.push({ key, value: u });
  }
}
console.log(`\nIdentical uk === en strings: ${identicalUkEn.length}`);
for (const item of identicalUkEn.slice(0, 40)) {
  console.log(`  - [${item.key}] = "${item.value}"`);
}

// 1d. Ukrainian spelling / typography / consistency heuristics in uk.ts
const ukTypoChecks: Array<{ key: string; reason: string; value: string }> = [];
for (const key of ukKeys) {
  const val = uk[key as keyof typeof uk];
  if (/  +/.test(val)) {
    ukTypoChecks.push({ key, reason: 'double_space', value: val });
  }
  if (/\s+[.,!?;:]/.test(val) && !val.includes('...')) {
    ukTypoChecks.push({ key, reason: 'space_before_punct', value: val });
  }
  if (/превью/i.test(val)) {
    ukTypoChecks.push({ key, reason: 'orthography_превью_vs_прев_ю', value: val });
  }
  if (/невірн/i.test(val)) {
    ukTypoChecks.push({ key, reason: 'calque_невірний_vs_неправильний_хибний', value: val });
  }
  if (/співпада/i.test(val)) {
    ukTypoChecks.push({ key, reason: 'calque_співпадає_vs_збігається', value: val });
  }
  if (/будь-ласка/i.test(val)) {
    ukTypoChecks.push({ key, reason: 'hyphen_будь_ласка', value: val });
  }
  if (/виключ(ати|ити|ено)/i.test(val) && /режим|опц|акаунт/i.test(val)) {
    ukTypoChecks.push({ key, reason: 'calque_виключити_vs_вимкнути', value: val });
  }
  if (/відкрити|закрити/i.test(val) === false && /натиснувши/i.test(val)) {
    // ok
  }
  // Check straight ASCII quotes '' or "" inside Ukrainian prose (skipping code/tokens)
  if (/\bPIN\b|\bПІН\b/.test(val)) {
    ukTypoChecks.push({ key, reason: 'PIN_vs_ПІН_terminology', value: val });
  }
  if (/\bфід\b|\bстрічк/i.test(val)) {
    // track separately
  }
}
console.log(`\nUkrainian orthography / terminology / spacing notices in uk.ts: ${ukTypoChecks.length}`);
for (const item of ukTypoChecks) {
  console.log(`  - [${item.key}] (${item.reason}): "${item.value}"`);
}

// Track feed vs стрічка and Vault vs Сховище consistency
let countFeed = 0;
let countStrichka = 0;
let countPinCyr = 0;
let countPinLat = 0;
let countPrevApostrophe = 0;
let countPrevSoft = 0;
for (const key of ukKeys) {
  const val = uk[key as keyof typeof uk];
  if (/\bфід(у|ом|і|а|ів)?\b/i.test(val)) countFeed++;
  if (/стріч(ка|ку|ці|ки|кою)/i.test(val)) countStrichka++;
  if (/ПІН/i.test(val)) countPinCyr++;
  if (/\bPIN\b/.test(val)) countPinLat++;
  if (/прев['’]ю/i.test(val)) countPrevApostrophe++;
  if (/превью/i.test(val)) countPrevSoft++;
}
console.log(`\nTerminology consistency in uk.ts:`);
console.log(`  - "фід*" vs "стрічк*": ${countFeed} vs ${countStrichka}`);
console.log(`  - "ПІН*" vs "PIN": ${countPinCyr} vs ${countPinLat}`);
console.log(`  - "прев'ю" vs "превью": ${countPrevApostrophe} vs ${countPrevSoft}`);

// 1e. Missing & unused translation keys across production files
const referencedKeys = new Set<string>();
const missingRefs: Array<{ key: string; file: string; line: number }> = [];
const callRe = /\b(?:t|loc|translate|getCurrentTranslation)\(\s*['"]([a-zA-Z0-9_-]+)['"]/g;
const getTransRe = /\bgetTranslation\([^,]+,\s*['"]([a-zA-Z0-9_-]+)['"]/g;

// Also collect dynamic key patterns like `audioPreset_${...}` or `pkgDesc_${...}` or `themeName...`
const dynamicPrefixes = new Set<string>();

for (const file of prodFiles) {
  if (file.includes(`${path.sep}locales${path.sep}`)) continue;
  const text = fs.readFileSync(file, 'utf8');
  const lines = text.split('\n');
  lines.forEach((line, idx) => {
    let m: RegExpExecArray | null;
    const r1 = new RegExp(callRe);
    while ((m = r1.exec(line)) !== null) {
      referencedKeys.add(m[1]);
      if (!(m[1] in uk)) {
        missingRefs.push({ key: m[1], file: path.relative(ROOT, file), line: idx + 1 });
      }
    }
    const r2 = new RegExp(getTransRe);
    while ((m = r2.exec(line)) !== null) {
      referencedKeys.add(m[1]);
      if (!(m[1] in uk)) {
        missingRefs.push({ key: m[1], file: path.relative(ROOT, file), line: idx + 1 });
      }
    }
    // Check quoted keys passed in objects (labelKey: '...', titleKey: '...')
    const propKeyRe = /(?:labelKey|titleKey|descKey|textKey|nameKey|translationKey|key):\s*['"]([a-zA-Z0-9_-]+)['"]/g;
    while ((m = propKeyRe.exec(line)) !== null) {
      if (m[1] in uk) referencedKeys.add(m[1]);
    }
    // Track template literal key constructions like t(`audioPreset_${id}_name`)
    const tplRe = /\bt\(\s*`([a-zA-Z0-9_-]+)\$\{/g;
    while ((m = tplRe.exec(line)) !== null) {
      dynamicPrefixes.add(m[1]);
    }
  });
}

// Also scan indirect TranslationKey string occurrences anywhere in prodFiles (excluding locales/)
const allProdText = prodFiles
  .filter((f) => !f.includes(`${path.sep}locales${path.sep}`))
  .map((f) => fs.readFileSync(f, 'utf8'))
  .join('\n');

const trulyUnusedKeys: string[] = [];
for (const key of ukKeys) {
  if (referencedKeys.has(key)) continue;
  let matchedPrefix = false;
  for (const p of dynamicPrefixes) {
    if (key.startsWith(p)) {
      matchedPrefix = true;
      break;
    }
  }
  if (matchedPrefix) continue;
  // Also check if key appears as string literal anywhere in prod code (e.g. toolsMap, theme presets, changelog, etc.)
  const literalRegex = new RegExp(`['"\`]${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"\`]`);
  if (!literalRegex.test(allProdText)) {
    trulyUnusedKeys.push(key);
  }
}

console.log(`\nMissing t('...') keys in uk.ts: ${missingRefs.length}`);
for (const m of missingRefs) {
  console.log(`  - ${m.key} at ${m.file}:${m.line}`);
}
console.log(`\nUnused / orphan keys in uk.ts (never referenced literally or via known dynamic prefix): ${trulyUnusedKeys.length}`);
console.log(`  Sample: ${trulyUnusedKeys.slice(0, 50).join(', ')}`);

// 1f. Hardcoded visible UI strings in components/hooks/reader/modals
console.log('\n====================================================');
console.log('2. HARDCODED UI STRINGS CHECK (i18n VIOLATIONS)');
console.log('====================================================');
const hardcodedFindings: Array<{ file: string; line: number; kind: string; text: string }> = [];
for (const file of prodFiles) {
  if (file.includes(`${path.sep}locales${path.sep}`) || file.endsWith('changelog.ts')) continue;
  const rel = path.relative(ROOT, file);
  if (!rel.startsWith('src/components/') && !rel.startsWith('src/hooks/')) continue;
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) return;
    if (/[А-Яа-яІіЇїЄєҐґ]/.test(trimmed)) {
      hardcodedFindings.push({ file: rel, line: idx + 1, kind: 'cyrillic', text: trimmed.slice(0, 120) });
    }
    const attrM = trimmed.match(/(?:title|placeholder|aria-label)=["']([A-Za-z][^"'{]+)["']/);
    if (attrM) {
      hardcodedFindings.push({ file: rel, line: idx + 1, kind: 'eng_attr', text: trimmed.slice(0, 120) });
    }
    const jsxTextM = trimmed.match(/>([A-Z][a-zA-Z0-9\s,&.'!?-]{2,})</);
    if (jsxTextM && !trimmed.includes('t(') && !trimmed.includes('loc(')) {
      hardcodedFindings.push({ file: rel, line: idx + 1, kind: 'eng_jsx', text: trimmed.slice(0, 120) });
    }
  });
}
console.log(`Hardcoded UI string candidates in src/components + src/hooks: ${hardcodedFindings.length}`);
for (const h of hardcodedFindings) {
  console.log(`  - [${h.kind}] ${h.file}:${h.line} -> ${h.text}`);
}

console.log('\n====================================================');
console.log('3. ZUSTAND STORES & MODULE INTERCONNECTEDNESS AUDIT');
console.log('====================================================');

const storeDir = path.join(ROOT, 'src/store');
const storeFiles = fs.readdirSync(storeDir).filter((f) => f.endsWith('.ts') && f !== 'index.ts');

for (const sfName of storeFiles) {
  const full = path.join(storeDir, sfName);
  const srcText = fs.readFileSync(full, 'utf8');
  const sf = ts.createSourceFile(full, srcText, ts.ScriptTarget.Latest, true);
  const exportedHooks: string[] = [];
  sf.forEachChild((node) => {
    if (ts.isVariableStatement(node) && node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) {
      for (const decl of node.declarationList.declarations) {
        if (ts.isIdentifier(decl.name) && decl.name.text.startsWith('use')) {
          exportedHooks.push(decl.name.text);
        }
      }
    }
  });

  for (const hookName of exportedHooks) {
    let usageCount = 0;
    const usedIn: string[] = [];
    for (const pf of prodFiles) {
      if (pf.startsWith(storeDir) || pf.endsWith('src/store.ts')) continue;
      const content = fs.readFileSync(pf, 'utf8');
      if (new RegExp(`\\b${hookName}\\b`).test(content)) {
        usageCount++;
        usedIn.push(path.relative(ROOT, pf));
      }
    }
    console.log(`Store ${hookName.padEnd(28)} (${sfName.padEnd(26)}): ${usageCount} prod files`);
    if (usageCount === 0) {
      console.log(`  [!] DEAD STORE: ${hookName} is NEVER used in production code!`);
    }
  }
}

// Check dead files in src/ (modules never imported anywhere in prodFiles)
console.log('\n====================================================');
console.log('4. UNIMPORTED / ORPHAN MODULES CHECK IN src/');
console.log('====================================================');
const nonEntryProdFiles = prodFiles.filter((f) => {
  const rel = path.relative(ROOT, f);
  return !['src/main.tsx', 'src/App.tsx', 'src/vite-env.d.ts', 'src/workers/editorWorker.ts', 'src/sw.ts'].includes(rel)
    && !rel.startsWith('src/locales/')
    && !rel.endsWith('.d.ts');
});
const allProdContents = new Map<string, string>();
for (const f of prodFiles) {
  allProdContents.set(f, fs.readFileSync(f, 'utf8'));
}
const orphanFiles: string[] = [];
for (const f of nonEntryProdFiles) {
  const baseNoExt = path.basename(f).replace(/\.(ts|tsx)$/, '');
  const rel = path.relative(ROOT, f);
  let foundRef = false;
  for (const [otherPath, content] of allProdContents.entries()) {
    if (otherPath === f) continue;
    // Check if imported via path or basename (handles index.ts as directory import)
    if (baseNoExt === 'index') {
      const parentDir = path.basename(path.dirname(f));
      if (content.includes(`/${parentDir}'`) || content.includes(`/${parentDir}"`) || content.includes(`/${parentDir}/index`)) {
        foundRef = true;
        break;
      }
    } else if (content.includes(`/${baseNoExt}'`) || content.includes(`/${baseNoExt}"`) || content.includes(`/${baseNoExt}\``) || content.includes(`'${baseNoExt}'`)) {
      foundRef = true;
      break;
    }
  }
  if (!foundRef) {
    orphanFiles.push(rel);
  }
}
console.log(`Potentially unimported/orphan modules in src/: ${orphanFiles.length}`);
for (const ofile of orphanFiles) {
  console.log(`  - ${ofile}`);
}

// 5. Check duplicate localStorage keys across modules
console.log('\n====================================================');
console.log('5. LOCALSTORAGE KEY CONTENTION / DUPLICATE WRITERS');
console.log('====================================================');
const lsMap = new Map<string, Array<{ file: string; op: string; line: number }>>();
for (const f of prodFiles) {
  const rel = path.relative(ROOT, f);
  const lines = fs.readFileSync(f, 'utf8').split('\n');
  lines.forEach((line, idx) => {
    const mRe = /localStorage\.(getItem|setItem|removeItem)\(\s*(['"`][^'"`]+['"`])/g;
    let m: RegExpExecArray | null;
    while ((m = mRe.exec(line)) !== null) {
      const key = m[2].slice(1, -1);
      if (!lsMap.has(key)) lsMap.set(key, []);
      lsMap.get(key)!.push({ file: rel, op: m[1], line: idx + 1 });
    }
  });
}
for (const [k, ops] of [...lsMap.entries()].sort((a, b) => b[1].length - a[1].length)) {
  const writers = ops.filter((o) => o.op !== 'getItem');
  const uniqueWriterFiles = new Set(writers.map((w) => w.file));
  if (uniqueWriterFiles.size > 1) {
    console.log(`  [!] Key "${k}" written by ${uniqueWriterFiles.size} DIFFERENT files:`);
    for (const w of writers) {
      console.log(`      - ${w.file}:${w.line} (${w.op})`);
    }
  }
}
