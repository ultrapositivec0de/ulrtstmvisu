import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function walk(dir, filter = () => true, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git' || entry.name === 'target') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, filter, out);
    else if (filter(full)) out.push(full);
  }
  return out;
}

const rel = (p) => path.relative(ROOT, p);

// 1. Scan all markdown plans
const mdFiles = [
  ...walk(path.join(ROOT, 'fix_test_patcn'), (f) => f.endsWith('.md')),
  ...['README.md', 'CHANGELOG.md', 'AGENTS.md', 'звіт_аналізу_проєкту.md', 'нова_пропозиція_roadmap.md']
    .map((f) => path.join(ROOT, f))
    .filter((f) => fs.existsSync(f)),
];

const deferredRe = /(відкладен|пізніше|не реалізован|частково|потрібн|залишилось|не завершен|TODO|FIXME|HACK|TBD|WIP|DEFERRED|postponed|not implemented|follow-up|next turn|наступн\w* раз|поза межами|out of scope|pending|blocked|manual|вручну)/i;
const checkboxUncheckedRe = /^\s*[-*]\s*\[\s\]\s+(.+)$/;
const checkboxCheckedRe = /^\s*[-*]\s*\[[xX]\]\s+(.+)$/;
const checkboxPartialRe = /^\s*[-*]\s*\[[~\/\-]\]\s+(.+)$/;

const planSummary = [];
for (const f of mdFiles) {
  const txt = fs.readFileSync(f, 'utf8');
  const lines = txt.split(/\r?\n/);
  const unchecked = [];
  const partial = [];
  let checkedCount = 0;
  const deferredHits = [];

  lines.forEach((line, idx) => {
    const u = line.match(checkboxUncheckedRe);
    if (u) unchecked.push({ line: idx + 1, text: u[1].trim().slice(0, 140) });
    const p = line.match(checkboxPartialRe);
    if (p) partial.push({ line: idx + 1, text: p[1].trim().slice(0, 140) });
    if (checkboxCheckedRe.test(line)) checkedCount++;
    if (deferredRe.test(line) && !line.trim().startsWith('<!--') && line.length < 300) {
      if (f.includes('roadmap_v2') || f.includes('PLAN') || f.includes('STAGE') || f.includes('AUDIT') || f.includes('COMPACT') || f.includes('нова_пропозиція')) {
        deferredHits.push({ line: idx + 1, text: line.trim().slice(0, 160) });
      }
    }
  });

  if (unchecked.length > 0 || partial.length > 0 || deferredHits.length > 0 || f.includes('roadmap_v2')) {
    planSummary.push({
      file: rel(f),
      checkedCount,
      uncheckedCount: unchecked.length,
      partialCount: partial.length,
      unchecked: unchecked.slice(0, 15),
      partial: partial.slice(0, 10),
      deferredCount: deferredHits.length,
      deferredSample: deferredHits.slice(0, 12),
    });
  }
}

// 2. Scan src/ and src-tauri/ for code debt markers
const codeFiles = [
  ...walk(path.join(ROOT, 'src'), (f) => /\.(ts|tsx|js|jsx|css)$/.test(f)),
  ...walk(path.join(ROOT, 'src-tauri/src'), (f) => /\.rs$/.test(f)),
  ...walk(path.join(ROOT, 'scripts'), (f) => /\.(js|mjs|cjs|ts)$/.test(f)),
];

const debtMarkers = [];
const neutralinoRefs = [];
const windowPopups = [];
const emptyHandlers = [];
const consoleLogs = [];
const rawTailwindColors = [];
const fileSizes = [];

for (const f of codeFiles) {
  const txt = fs.readFileSync(f, 'utf8');
  const lines = txt.split(/\r?\n/);
  const r = rel(f);
  if (r.startsWith('src/') && !r.includes('src/locales/') && !r.endsWith('.css')) {
    fileSizes.push({ file: r, lines: lines.length });
  }
  lines.forEach((line, idx) => {
    if (/\b(TODO|FIXME|HACK|XXX|TBD|WIP|DEFERRED|PLACEHOLDER|NOT IMPLEMENTED)\b/.test(line)) {
      debtMarkers.push({ file: r, line: idx + 1, text: line.trim().slice(0, 140) });
    }
    if (/neutralino|__neutralino|NEU_|neu\b|build-neu|desktop-neu|neutralinojs/i.test(line)) {
      neutralinoRefs.push({ file: r, line: idx + 1, text: line.trim().slice(0, 140) });
    }
    if (/\bwindow\.(alert|confirm|prompt|open)\s*\(/.test(line)) {
      windowPopups.push({ file: r, line: idx + 1, text: line.trim().slice(0, 140) });
    }
    if (/on[A-Z]\w*=\{\s*\(\)\s*=>\s*\{\s*\}\s*\}/.test(line)) {
      emptyHandlers.push({ file: r, line: idx + 1, text: line.trim().slice(0, 140) });
    }
    if (/\bconsole\.(log|debug)\s*\(/.test(line) && !r.startsWith('scripts/')) {
      consoleLogs.push({ file: r, line: idx + 1, text: line.trim().slice(0, 120) });
    }
    if (r.endsWith('.tsx') && /\b(bg|text|border)-(slate|gray|zinc|neutral|stone|white)-\d|\bbg-white\b/.test(line)) {
      rawTailwindColors.push({ file: r, line: idx + 1 });
    }
  });
}

// 3. Check Neutralino leftover directories/files
const neutralinoFiles = [];
for (const dir of ['neutralino-build', 'dev-neu', '.github']) {
  for (const f of walk(path.join(ROOT, dir))) {
    if (dir !== '.github' || /neutralino|neu/i.test(f) || /neutralino|build-neu/i.test(fs.readFileSync(f, 'utf8'))) {
      neutralinoFiles.push(rel(f));
    }
  }
}

// 4. Check roadmap_v2 completeness specifically
const roadmapFiles = planSummary.filter((p) => p.file.includes('roadmap_v2'));
const activeUnchecked = planSummary
  .filter((p) => p.uncheckedCount > 0 || p.partialCount > 0)
  .sort((a, b) => (b.uncheckedCount + b.partialCount) - (a.uncheckedCount + a.partialCount));

// 5. Monoliths (>400 LOC)
const monoliths = fileSizes.filter((f) => f.lines > 400).sort((a, b) => b.lines - a.lines);

// 6. Check duplicate stores (`src/store/` vs `src/stores/`)
const storeDir = walk(path.join(ROOT, 'src/store'), (f) => f.endsWith('.ts')).map(rel);
const storesDir = walk(path.join(ROOT, 'src/stores'), (f) => f.endsWith('.ts')).map(rel);

const report = {
  generatedAt: new Date().toISOString(),
  roadmapV2: roadmapFiles,
  plansWithUncheckedCount: activeUnchecked.length,
  plansWithUnchecked: activeUnchecked.map((p) => ({
    file: p.file,
    checkedCount: p.checkedCount,
    uncheckedCount: p.uncheckedCount,
    partialCount: p.partialCount,
    unchecked: p.unchecked,
    partial: p.partial,
  })),
  deferredMentionsInPlans: planSummary
    .filter((p) => p.deferredCount > 0)
    .sort((a, b) => b.deferredCount - a.deferredCount)
    .slice(0, 20)
    .map((p) => ({ file: p.file, count: p.deferredCount, sample: p.deferredSample.slice(0, 5) })),
  codeDebtMarkers: debtMarkers,
  neutralinoRefsCount: neutralinoRefs.length,
  neutralinoRefsSample: neutralinoRefs.slice(0, 30),
  neutralinoFiles,
  windowPopups,
  emptyHandlers,
  consoleLogsCount: consoleLogs.length,
  consoleLogsSample: consoleLogs.slice(0, 15),
  rawTailwindColorsFiles: Object.entries(
    rawTailwindColors.reduce((acc, x) => {
      acc[x.file] = (acc[x.file] || 0) + 1;
      return acc;
    }, {})
  ).sort((a, b) => b[1] - a[1]),
  monoliths,
  storeSplit: { src_store: storeDir, src_stores: storesDir },
};

fs.writeFileSync(path.join(ROOT, 'fix_test_patcn/out_plans_and_debt.json'), JSON.stringify(report, null, 2));
console.log('=== PLANS & DEBT SUMMARY ===');
console.log('Roadmap v2 files:', roadmapFiles.length);
roadmapFiles.forEach((r) => console.log(`  ${r.file}: [x]=${r.checkedCount}, [ ]=${r.uncheckedCount}, [~]=${r.partialCount}, deferredMentions=${r.deferredCount}`));
console.log('Plans with unchecked/partial items:', activeUnchecked.length);
activeUnchecked.slice(0, 20).forEach((p) => console.log(`  ${p.file}: [x]=${p.checkedCount}, [ ]=${p.uncheckedCount}, [~]=${p.partialCount}`));
console.log('Code debt markers (TODO/FIXME/etc):', debtMarkers.length);
console.log('Neutralino refs in code:', neutralinoRefs.length, '| files:', neutralinoFiles.length);
console.log('window.alert/confirm/prompt/open:', windowPopups.length);
console.log('Empty inline handlers:', emptyHandlers.length);
console.log('console.log/debug in src:', consoleLogs.length);
console.log('Files > 400 LOC (excl locales/css):', monoliths.length);
monoliths.slice(0, 15).forEach((m) => console.log(`  ${m.file}: ${m.lines} LOC`));
console.log('Raw Tailwind palette files:', report.rawTailwindColorsFiles.length);
console.log('Store split:', storeDir.length, 'in src/store/,', storesDir.length, 'in src/stores/');
