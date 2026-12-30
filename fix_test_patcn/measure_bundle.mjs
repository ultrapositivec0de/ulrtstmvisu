import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const ASSETS_DIR = path.join(DIST_DIR, 'assets');
const INDEX_HTML = path.join(DIST_DIR, 'index.html');

if (!fs.existsSync(ASSETS_DIR) || !fs.existsSync(INDEX_HTML)) {
  console.error('dist/ not found. Run npm run build first.');
  process.exit(1);
}

const html = fs.readFileSync(INDEX_HTML, 'utf8');
const criticalFiles = new Set();

for (const m of html.matchAll(/(?:src|href)=["']\.?\/assets\/([^"']+)["']/g)) {
  criticalFiles.add(m[1]);
}

const entries = fs.readdirSync(ASSETS_DIR)
  .filter((name) => !name.endsWith('.map'))
  .map((name) => {
    const full = path.join(ASSETS_DIR, name);
    const buf = fs.readFileSync(full);
    const gz = zlib.gzipSync(buf, { level: 9 });
    const ext = path.extname(name).toLowerCase();
    const kind =
      ext === '.js' ? 'js' :
      ext === '.css' ? 'css' :
      /\.(woff2?|ttf|otf|eot)$/.test(ext) ? 'font' : 'other';
    return {
      name,
      kind,
      critical: criticalFiles.has(name),
      rawBytes: buf.length,
      gzipBytes: gz.length,
    };
  });

const sum = (list, key) => list.reduce((acc, item) => acc + item[key], 0);
const kb = (bytes) => Number((bytes / 1024).toFixed(2));

const byKind = (kind) => entries.filter((e) => e.kind === kind);
const criticalJs = entries.filter((e) => e.kind === 'js' && e.critical);
const criticalCss = entries.filter((e) => e.kind === 'css' && e.critical);
const lazyJs = entries.filter((e) => e.kind === 'js' && !e.critical);

const report = {
  total: {
    files: entries.length,
    rawKB: kb(sum(entries, 'rawBytes')),
    gzipKB: kb(sum(entries, 'gzipBytes')),
  },
  jsAll: {
    count: byKind('js').length,
    rawKB: kb(sum(byKind('js'), 'rawBytes')),
    gzipKB: kb(sum(byKind('js'), 'gzipBytes')),
  },
  cssAll: {
    count: byKind('css').length,
    rawKB: kb(sum(byKind('css'), 'rawBytes')),
    gzipKB: kb(sum(byKind('css'), 'gzipBytes')),
  },
  fontsAll: {
    count: byKind('font').length,
    rawKB: kb(sum(byKind('font'), 'rawBytes')),
    gzipKB: kb(sum(byKind('font'), 'gzipBytes')),
  },
  criticalInitialPath: {
    jsCount: criticalJs.length,
    jsRawKB: kb(sum(criticalJs, 'rawBytes')),
    jsGzipKB: kb(sum(criticalJs, 'gzipBytes')),
    cssCount: criticalCss.length,
    cssRawKB: kb(sum(criticalCss, 'rawBytes')),
    cssGzipKB: kb(sum(criticalCss, 'gzipBytes')),
    totalRawKB: kb(sum(criticalJs, 'rawBytes') + sum(criticalCss, 'rawBytes')),
    totalGzipKB: kb(sum(criticalJs, 'gzipBytes') + sum(criticalCss, 'gzipBytes')),
    files: [...criticalJs, ...criticalCss]
      .sort((a, b) => b.rawBytes - a.rawBytes)
      .map((e) => ({ name: e.name, kind: e.kind, rawKB: kb(e.rawBytes), gzipKB: kb(e.gzipBytes) })),
  },
  topLazyJs: lazyJs
    .sort((a, b) => b.rawBytes - a.rawBytes)
    .slice(0, 15)
    .map((e) => ({ name: e.name, rawKB: kb(e.rawBytes), gzipKB: kb(e.gzipBytes) })),
};

console.log(JSON.stringify(report, null, 2));
