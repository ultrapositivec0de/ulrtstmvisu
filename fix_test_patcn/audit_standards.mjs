import fs from 'node:fs';
import path from 'node:path';

function walk(dir, filter = () => true) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (['node_modules', '.git', 'dist'].includes(entry.name)) continue;
      results.push(...walk(full, filter));
    } else if (filter(full)) {
      results.push(full);
    }
  }
  return results;
}

const srcFiles = walk('src', (f) => /\.(ts|tsx|css)$/.test(f));
const tsFiles = srcFiles.filter((f) => /\.(ts|tsx)$/.test(f));
const tsxFiles = srcFiles.filter((f) => f.endsWith('.tsx'));

let totalLoc = 0;
const largeFiles = [];
const stats = {
  anyCount: 0,
  tsIgnore: 0,
  tsExpectError: 0,
  eslintDisable: 0,
  consoleLog: 0,
  consoleWarnError: 0,
  todoFixme: 0,
  emptyCatch: 0,
  dangerouslySetInnerHTML: 0,
  innerHTMLWrite: 0,
  outerHTML: 0,
  evalOrNewFunc: 0,
  domPurifyRefs: 0,
  windowOpen: 0,
  windowAlertConfirmPrompt: 0,
  hardcodedSecretHints: [],
  rawPaletteClasses: 0,
  bgWhiteCount: 0,
  importantCount: 0,
  inlineStyleCount: 0,
  imgTags: 0,
  imgMissingAlt: 0,
  divSpanOnClick: 0,
  ariaLabels: 0,
  roleDialog: 0,
  ariaModal: 0,
  ariaLive: 0,
  focusVisibleCss: 0,
  reducedMotion: 0,
  tabIndex: 0,
  errorBoundaryFiles: [],
  suspenseCount: 0,
  reactMemoCount: 0,
  useMemoCount: 0,
  useCallbackCount: 0,
  useEffectCount: 0,
  localStorageRefs: 0,
  sessionStorageRefs: 0,
  indexedDbRefs: 0,
  fetchCalls: 0,
  abortControllerRefs: 0,
  hardcodedCyrillicInTsx: 0,
  langBinaryTernary: 0,
  tFallbackInline: 0,
  overscrollContain: 0,
  maxWViewport: 0,
};

const dangerousSamples = {
  dangerouslySetInnerHTML: [],
  innerHTMLWrite: [],
  windowOpen: [],
  windowAlertConfirmPrompt: [],
  divSpanOnClick: [],
  rawPalette: [],
  hardcodedCyrillic: [],
  emptyCatch: [],
};

for (const file of srcFiles) {
  const content = fs.readFileSync(file, 'utf8');
  const lines = content.split('\n');
  const isCss = file.endsWith('.css');
  const isTsx = file.endsWith('.tsx');
  const isLocale = file.startsWith(path.join('src', 'locales'));
  const isChangelog = file.includes('changelog');
  totalLoc += lines.length;

  if (!isLocale && !isChangelog && lines.length > 400) {
    largeFiles.push({ file, loc: lines.length });
  }

  if (isCss) {
    stats.importantCount += (content.match(/!important/g) || []).length;
    stats.focusVisibleCss += (content.match(/:focus-visible/g) || []).length;
    stats.reducedMotion += (content.match(/prefers-reduced-motion/g) || []).length;
    stats.overscrollContain += (content.match(/overscroll-behavior\s*:\s*contain/g) || []).length;
    continue;
  }

  // TS/TSX checks
  stats.anyCount += (content.match(/(?::\s*any\b|\bas\s+any\b|<any>)/g) || []).length;
  stats.tsIgnore += (content.match(/@ts-ignore/g) || []).length;
  stats.tsExpectError += (content.match(/@ts-expect-error/g) || []).length;
  stats.eslintDisable += (content.match(/eslint-disable/g) || []).length;
  stats.consoleLog += (content.match(/\bconsole\.log\s*\(/g) || []).length;
  stats.consoleWarnError += (content.match(/\bconsole\.(warn|error)\s*\(/g) || []).length;
  stats.todoFixme += (content.match(/\b(TODO|FIXME|HACK|XXX)\b/g) || []).length;

  const emptyCatchMatches = content.match(/catch\s*(?:\([^)]*\))?\s*\{\s*\}/g) || [];
  stats.emptyCatch += emptyCatchMatches.length;
  if (emptyCatchMatches.length && dangerousSamples.emptyCatch.length < 10) {
    dangerousSamples.emptyCatch.push(`${file} (${emptyCatchMatches.length})`);
  }

  const dsiMatches = content.match(/dangerouslySetInnerHTML/g) || [];
  stats.dangerouslySetInnerHTML += dsiMatches.length;
  if (dsiMatches.length) dangerousSamples.dangerouslySetInnerHTML.push(`${file} (${dsiMatches.length})`);

  const innerMatches = content.match(/\.innerHTML\s*=/g) || [];
  stats.innerHTMLWrite += innerMatches.length;
  if (innerMatches.length) dangerousSamples.innerHTMLWrite.push(`${file} (${innerMatches.length})`);

  stats.outerHTML += (content.match(/\.outerHTML\s*=/g) || []).length;
  stats.evalOrNewFunc += (content.match(/\b(?:eval\s*\(|new\s+Function\s*\()/g) || []).length;
  stats.domPurifyRefs += (content.match(/DOMPurify/g) || []).length;

  const wOpen = content.match(/\bwindow\.open\s*\(/g) || [];
  stats.windowOpen += wOpen.length;
  if (wOpen.length) dangerousSamples.windowOpen.push(`${file} (${wOpen.length})`);

  const wAlert = content.match(/\bwindow\.(?:alert|confirm|prompt)\s*\(/g) || [];
  stats.windowAlertConfirmPrompt += wAlert.length;
  if (wAlert.length) dangerousSamples.windowAlertConfirmPrompt.push(`${file} (${wAlert.length})`);

  if (/(?:AIza[0-9A-Za-z\-_]{35}|sk-[0-9A-Za-z]{20,}|ghp_[0-9A-Za-z]{36}|AKIA[0-9A-Z]{16})/.test(content)) {
    stats.hardcodedSecretHints.push(file);
  }

  if (/ErrorBoundary|componentDidCatch|getDerivedStateFromError/.test(content)) {
    stats.errorBoundaryFiles.push(file);
  }

  stats.suspenseCount += (content.match(/<Suspense\b/g) || []).length;
  stats.reactMemoCount += (content.match(/React\.memo\s*\(|\bmemo\s*\(/g) || []).length;
  stats.useMemoCount += (content.match(/\buseMemo\s*\(/g) || []).length;
  stats.useCallbackCount += (content.match(/\buseCallback\s*\(/g) || []).length;
  stats.useEffectCount += (content.match(/\buseEffect\s*\(/g) || []).length;
  stats.localStorageRefs += (content.match(/\blocalStorage\b/g) || []).length;
  stats.sessionStorageRefs += (content.match(/\bsessionStorage\b/g) || []).length;
  stats.indexedDbRefs += (content.match(/\b(?:indexedDB|idb-keyval|openDB)\b/g) || []).length;
  stats.fetchCalls += (content.match(/\bfetch\s*\(/g) || []).length;
  stats.abortControllerRefs += (content.match(/\bAbortController\b/g) || []).length;
  stats.importantCount += (content.match(/!important/g) || []).length;
  stats.reducedMotion += (content.match(/reducedMotion|prefers-reduced-motion/g) || []).length;
  stats.overscrollContain += (content.match(/overscroll-contain|overscroll-behavior/g) || []).length;
  stats.maxWViewport += (content.match(/max-w-\[calc\(100vw/g) || []).length;

  if (!isLocale && !isChangelog) {
    const rawPal = content.match(/\b(?:bg|text|border)-(?:slate|gray|zinc|neutral|stone)-\d{2,3}\b/g) || [];
    stats.rawPaletteClasses += rawPal.length;
    if (rawPal.length && dangerousSamples.rawPalette.length < 10) {
      dangerousSamples.rawPalette.push(`${file} (${rawPal.length})`);
    }
    stats.bgWhiteCount += (content.match(/\bbg-white\b/g) || []).length;
    stats.inlineStyleCount += (content.match(/style=\{\{/g) || []).length;
    stats.langBinaryTernary += (content.match(/lang\s*===\s*['"](?:uk|en)['"]\s*\?/g) || []).length;
    stats.tFallbackInline += (content.match(/\bt\([^)]+\)\s*\|\|\s*['"]/g) || []).length;
  }

  if (isTsx) {
    const imgRe = /<img\b[^>]*>/g;
    let m;
    while ((m = imgRe.exec(content)) !== null) {
      stats.imgTags++;
      if (!/\balt\s*=/.test(m[0])) stats.imgMissingAlt++;
    }
    const divClick = content.match(/<(?:div|span)\b[^>]*onClick=/g) || [];
    stats.divSpanOnClick += divClick.length;
    if (divClick.length && dangerousSamples.divSpanOnClick.length < 10) {
      dangerousSamples.divSpanOnClick.push(`${file} (${divClick.length})`);
    }
    stats.ariaLabels += (content.match(/\baria-(?:label|labelledby|describedby)=/g) || []).length;
    stats.roleDialog += (content.match(/role=["']dialog["']/g) || []).length;
    stats.ariaModal += (content.match(/aria-modal=/g) || []).length;
    stats.ariaLive += (content.match(/aria-live=/g) || []).length;
    stats.tabIndex += (content.match(/tabIndex=/g) || []).length;

    if (!isLocale && !isChangelog) {
      const cyr = content.match(/[А-Яа-яЇїІіЄєҐґ]{3,}/g) || [];
      if (cyr.length > 0) {
        stats.hardcodedCyrillicInTsx += cyr.length;
        if (dangerousSamples.hardcodedCyrillic.length < 15) {
          dangerousSamples.hardcodedCyrillic.push(`${file} (${cyr.length})`);
        }
      }
    }
  }
}

largeFiles.sort((a, b) => b.loc - a.loc);

// Check i18n keys parity
function extractLocaleKeys(filePath) {
  if (!fs.existsSync(filePath)) return new Set();
  const text = fs.readFileSync(filePath, 'utf8');
  const keys = new Set();
  const re = /^\s*(?:['"]([a-zA-Z0-9_.-]+)['"]|([a-zA-Z0-9_]+))\s*:/gm;
  let m;
  while ((m = re.exec(text)) !== null) {
    keys.add(m[1] || m[2]);
  }
  return keys;
}

const localeNames = ['uk', 'en', 'es', 'ko'];
const localeKeys = {};
for (const l of localeNames) {
  localeKeys[l] = extractLocaleKeys(path.join('src', 'locales', `${l}.ts`));
}
const allLocaleKeys = new Set([...localeKeys.uk, ...localeKeys.en, ...localeKeys.es, ...localeKeys.ko]);
const localeParity = {};
for (const l of localeNames) {
  const missing = [...allLocaleKeys].filter((k) => !localeKeys[l].has(k));
  localeParity[l] = { count: localeKeys[l].size, missingCount: missing.length, sampleMissing: missing.slice(0, 10) };
}

// Dist bundle analysis
const distAssetsDir = path.join('dist', 'assets');
const distSummary = { totalBytes: 0, jsBytes: 0, cssBytes: 0, fontBytes: 0, otherBytes: 0, topChunks: [] };
if (fs.existsSync(distAssetsDir)) {
  const files = fs.readdirSync(distAssetsDir).map((name) => {
    const size = fs.statSync(path.join(distAssetsDir, name)).size;
    return { name, size };
  });
  for (const f of files) {
    distSummary.totalBytes += f.size;
    if (f.name.endsWith('.js')) distSummary.jsBytes += f.size;
    else if (f.name.endsWith('.css')) distSummary.cssBytes += f.size;
    else if (/\.(woff2?|ttf|otf|eot)$/.test(f.name)) distSummary.fontBytes += f.size;
    else distSummary.otherBytes += f.size;
  }
  files.sort((a, b) => b.size - a.size);
  distSummary.topChunks = files.filter((f) => f.name.endsWith('.js') || f.name.endsWith('.css')).slice(0, 15).map((f) => ({
    name: f.name,
    kb: Math.round((f.size / 1024) * 10) / 10,
  }));
}

console.log(JSON.stringify({
  files: { totalSrc: srcFiles.length, tsTsx: tsFiles.length, tsx: tsxFiles.length, totalLoc },
  largeFilesCount: largeFiles.length,
  topLargeFiles: largeFiles.slice(0, 20),
  stats,
  dangerousSamples,
  localeParity,
  distSummary: {
    totalMB: +(distSummary.totalBytes / (1024 * 1024)).toFixed(2),
    jsMB: +(distSummary.jsBytes / (1024 * 1024)).toFixed(2),
    cssKB: +(distSummary.cssBytes / 1024).toFixed(1),
    fontMB: +(distSummary.fontBytes / (1024 * 1024)).toFixed(2),
    otherMB: +(distSummary.otherBytes / (1024 * 1024)).toFixed(2),
    topChunks: distSummary.topChunks,
  },
}, null, 2));
