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

// Load locale dictionaries (extract key->value pairs via regex safely)
function parseLocale(file) {
  const txt = fs.readFileSync(file, 'utf8');
  const map = new Map();
  const re = /^\s*['"]?([a-zA-Z0-9_.\-]+)['"]?\s*:\s*(['"`])((?:\\.|(?!\2)[\s\S])*?)\2\s*,?\s*$/gm;
  let m;
  while ((m = re.exec(txt))) {
    map.set(m[1], m[3]);
  }
  return map;
}

const locales = {
  uk: parseLocale(path.join(ROOT, 'src/locales/uk.ts')),
  en: parseLocale(path.join(ROOT, 'src/locales/en.ts')),
  es: parseLocale(path.join(ROOT, 'src/locales/es.ts')),
  ko: parseLocale(path.join(ROOT, 'src/locales/ko.ts')),
};

// Inspect onboarding files
const onboardingFiles = [
  'src/store/onboardingStore.ts',
  'src/components/onboarding/OnboardingTourOverlay.tsx',
  'src/components/onboarding/InteractiveGuideOverlay.tsx',
  'src/components/onboarding/onboardingGuideCatalog.ts',
].filter((f) => fs.existsSync(path.join(ROOT, f)));

const srcFiles = walk(path.join(ROOT, 'src'), (f) => /\.(ts|tsx)$/.test(f));

// Gather all data-tour, data-guide, id attributes across src/
const attrIndex = new Map();
for (const f of srcFiles) {
  const r = rel(f);
  if (r.startsWith('src/components/onboarding/') || r.startsWith('src/locales/')) continue;
  const txt = fs.readFileSync(f, 'utf8');
  const lines = txt.split(/\r?\n/);
  lines.forEach((line, idx) => {
    for (const m of line.matchAll(/data-(?:tour|guide|onboarding)(?:-[a-z]+)?=["'`]([^"'`]+)["'`]/g)) {
      const k = m[0].split('=')[0] + '=' + m[1];
      if (!attrIndex.has(k)) attrIndex.set(k, []);
      attrIndex.get(k).push({ file: r, line: idx + 1, lineText: line.trim().slice(0, 130) });
    }
    for (const m of line.matchAll(/tourId\s*[:=]\s*["'`]([^"'`]+)["'`]/g)) {
      const k = `data-tour=${m[1]}`;
      if (!attrIndex.has(k)) attrIndex.set(k, []);
      attrIndex.get(k).push({ file: r, line: idx + 1, lineText: line.trim().slice(0, 130) });
    }
  });
}

// Parse selectors and locale keys from onboarding files
const referencedSelectors = [];
const referencedKeys = new Set();
const onboardingDetails = {};

for (const f of onboardingFiles) {
  const txt = fs.readFileSync(path.join(ROOT, f), 'utf8');
  onboardingDetails[f] = txt.split(/\r?\n/).length;

  for (const m of txt.matchAll(/\[data-(?:tour|guide|onboarding)(?:-[a-z]+)?=["']([^"']+)["']\]/g)) {
    const fullAttr = m[0].slice(1, -1).replace(/["']/g, '');
    referencedSelectors.push({ file: f, selector: m[0], key: fullAttr });
  }
  for (const m of txt.matchAll(/(?:target|selector|anchor)\s*:\s*['"]([^'"]+)['"]/g)) {
    referencedSelectors.push({ file: f, selector: m[1], key: m[1].replace(/[\[\]"']/g, '') });
  }
  for (const m of txt.matchAll(/(?:titleKey|descKey|bodyKey|hintKey|labelKey|stepKey|descriptionKey|explanationKey)\s*:\s*['"]([^'"]+)['"]/g)) {
    referencedKeys.add(m[1]);
  }
  for (const m of txt.matchAll(/\bt\(\s*['"]([^'"]+)['"]/g)) {
    referencedKeys.add(m[1]);
  }
  // Check literal keys matching onboarding.*/tour.*/guide.*
  for (const m of txt.matchAll(/['"]((?:onboarding|tour|guide)[._][a-zA-Z0-9_.\-]+)['"]/g)) {
    referencedKeys.add(m[1]);
  }
}

// Also gather all onboarding/tour/guide keys in uk locale
const allOnboardingLocaleKeys = [...locales.uk.keys()].filter((k) => /^(onboarding|tour|guide)[._]/i.test(k));
allOnboardingLocaleKeys.forEach((k) => referencedKeys.add(k));

// Check selector existence
const uniqueSel = new Map();
for (const s of referencedSelectors) {
  if (!uniqueSel.has(s.selector)) uniqueSel.set(s.selector, s);
}

const selectorCheck = [];
for (const [sel, meta] of uniqueSel.entries()) {
  let matches = [];
  const dataMatch = sel.match(/data-(tour|guide|onboarding)(?:-[a-z]+)?=["']?([^"'\]]+)/);
  if (dataMatch) {
    const k = `data-${dataMatch[1]}=${dataMatch[2]}`;
    matches = attrIndex.get(k) || [];
  } else if (sel.startsWith('#')) {
    const id = sel.slice(1);
    for (const f of srcFiles) {
      const r = rel(f);
      if (r.startsWith('src/locales/')) continue;
      const txt = fs.readFileSync(f, 'utf8');
      if (txt.includes(`id="${id}"`) || txt.includes(`id='${id}'`) || txt.includes(`id={\`${id}`)) {
        matches.push({ file: r, line: 0 });
      }
    }
  } else {
    // Fallback string search across src/
    for (const f of srcFiles) {
      const r = rel(f);
      if (r.startsWith('src/components/onboarding/') || r.startsWith('src/locales/')) continue;
      const txt = fs.readFileSync(f, 'utf8');
      if (txt.includes(meta.key)) {
        matches.push({ file: r, line: 0 });
      }
    }
  }
  selectorCheck.push({
    selector: sel,
    source: meta.file,
    matchCount: matches.length,
    matches: matches.map((m) => `${m.file}:${m.line}`),
  });
}

// Check i18n keys across all 4 locales
const i18nIssues = [];
for (const key of [...referencedKeys].sort()) {
  const missing = [];
  const empty = [];
  for (const lang of ['uk', 'en', 'es', 'ko']) {
    if (!locales[lang].has(key)) missing.push(lang);
    else if (!locales[lang].get(key).trim()) empty.push(lang);
  }
  if (missing.length || empty.length) {
    i18nIssues.push({ key, missing, empty });
  }
}

// Check locale key parity globally across all 4 locales
const allKeys = new Set([
  ...locales.uk.keys(),
  ...locales.en.keys(),
  ...locales.es.keys(),
  ...locales.ko.keys(),
]);
const globalLocaleParity = { uk: locales.uk.size, en: locales.en.size, es: locales.es.size, ko: locales.ko.size, union: allKeys.size };
const globalMissing = { uk: [], en: [], es: [], ko: [] };
for (const k of allKeys) {
  for (const lang of ['uk', 'en', 'es', 'ko']) {
    if (!locales[lang].has(k)) globalMissing[lang].push(k);
  }
}

// Check unused data-tour attributes in src/
const usedAttrKeys = new Set(selectorCheck.map((s) => s.selector));
const allFoundAttrs = [...attrIndex.entries()].map(([k, v]) => ({ attr: k, locations: v.map((x) => `${x.file}:${x.line}`) }));

// Search how onboarding is triggered across src/
const triggers = [];
for (const f of srcFiles) {
  const r = rel(f);
  if (r.startsWith('src/components/onboarding/') || r.startsWith('src/locales/') || r === 'src/store/onboardingStore.ts') continue;
  const txt = fs.readFileSync(f, 'utf8');
  txt.split(/\r?\n/).forEach((line, idx) => {
    if (/useOnboardingStore|startTour|openGuide|startGuide|OnboardingTour|InteractiveGuide|onboarding/i.test(line)) {
      triggers.push({ file: r, line: idx + 1, text: line.trim().slice(0, 140) });
    }
  });
}

// Check fallback behavior / transition hooks inside Onboarding files
const tourLogicSignals = {};
for (const f of onboardingFiles) {
  const txt = fs.readFileSync(path.join(ROOT, f), 'utf8');
  tourLogicSignals[f] = {
    hasScrollIntoView: /scrollIntoView/.test(txt),
    hasQuerySelector: /querySelector/.test(txt),
    hasSetTimeoutOrRaf: /setTimeout|requestAnimationFrame|MutationObserver/.test(txt),
    hasViewSwitch: /setViewMode|setActiveTab|setReaderOpen|setIsSidebarOpen|openModal|onEnter|beforeStep|action\s*:/.test(txt),
    hasFallbackIfMissing: /!target|!el|if\s*\(\s*!rect/.test(txt),
    hasKeyboardNav: /Escape|ArrowRight|ArrowLeft|keydown/.test(txt),
    hasDynamicOffset: /getBoundingClientRect/.test(txt),
  };
}

const out = {
  onboardingDetails,
  tourLogicSignals,
  selectorCheck,
  missingSelectors: selectorCheck.filter((s) => s.matchCount === 0),
  duplicateSelectors: selectorCheck.filter((s) => s.matchCount > 1),
  allFoundAttrs,
  i18nKeyCount: referencedKeys.size,
  i18nIssues,
  globalLocaleParity,
  globalMissingCounts: Object.fromEntries(Object.entries(globalMissing).map(([k, v]) => [k, v.length])),
  globalMissingSamples: Object.fromEntries(Object.entries(globalMissing).map(([k, v]) => [k, v.slice(0, 15)])),
  triggers,
};

fs.writeFileSync(path.join(ROOT, 'fix_test_patcn/out_onboarding.json'), JSON.stringify(out, null, 2));
console.log('=== ONBOARDING AUDIT SUMMARY ===');
console.log('Onboarding files:', onboardingDetails);
console.log('Logic signals:', JSON.stringify(tourLogicSignals, null, 2));
console.log('Selectors checked:', selectorCheck.length, '| Missing:', out.missingSelectors.length, '| Duplicates:', out.duplicateSelectors.length);
out.missingSelectors.forEach((s) => console.log(`  MISSING: ${s.selector} (from ${s.source})`));
console.log('All data-tour/guide attrs found in src/:', allFoundAttrs.length);
console.log('Onboarding i18n keys checked:', referencedKeys.size, '| Issues:', i18nIssues.length);
console.log('Global locale counts:', globalLocaleParity, '| Missing:', out.globalMissingCounts);
console.log('Triggers across src:', triggers.length);
