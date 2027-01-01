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
const modulePreloads = [];
const preloadedFonts = [];

for (const m of html.matchAll(/<link[^>]+href=["']\.?\/assets\/([^"']+)["'][^>]*>/g)) {
  const tag = m[0];
  const file = m[1];
  criticalFiles.add(file);
  if (tag.includes('rel="modulepreload"') || tag.includes("rel='modulepreload'")) {
    modulePreloads.push(file);
  }
  if (/\.(woff2?|ttf|otf|eot)$/i.test(file)) {
    preloadedFonts.push(file);
  }
}

for (const m of html.matchAll(/<script[^>]+src=["']\.?\/assets\/([^"']+)["']/g)) {
  criticalFiles.add(m[1]);
}

const entries = fs.readdirSync(ASSETS_DIR)
  .filter((name) => !name.endsWith('.map'))
  .map((name) => {
    const full = path.join(ASSETS_DIR, name);
    const buf = fs.readFileSync(full);
    const gz = zlib.gzipSync(buf, { level: 9 });
    const br = zlib.brotliCompressSync(buf, {
      params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 },
    });
    const ext = path.extname(name).toLowerCase();
    const kind =
      ext === '.js' ? 'js' :
      ext === '.css' ? 'css' :
      /\.(woff2?|ttf|otf|eot)$/.test(ext) ? 'font' : 'other';
    return {
      name,
      kind,
      critical: criticalFiles.has(name),
      modulePreload: modulePreloads.includes(name),
      rawBytes: buf.length,
      gzipBytes: gz.length,
      brotliBytes: br.length,
    };
  });

const sum = (list, key) => list.reduce((acc, item) => acc + item[key], 0);
const kb = (bytes) => Number((bytes / 1024).toFixed(2));
const stats = (list) => ({
  count: list.length,
  rawKB: kb(sum(list, 'rawBytes')),
  gzipKB: kb(sum(list, 'gzipBytes')),
  brotliKB: kb(sum(list, 'brotliBytes')),
});

const byKind = (kind) => entries.filter((e) => e.kind === kind);
const criticalJs = entries.filter((e) => e.kind === 'js' && e.critical);
const criticalCss = entries.filter((e) => e.kind === 'css' && e.critical);
const preloadJs = entries.filter((e) => e.modulePreload);
const lazyJs = entries.filter((e) => e.kind === 'js' && !e.critical);
const opendyslexicFonts = byKind('font').filter((e) => e.name.toLowerCase().includes('opendyslexic'));

const report = {
  generatedAt: new Date().toISOString(),
  total: stats(entries),
  jsAll: stats(byKind('js')),
  cssAll: stats(byKind('css')),
  fontsAll: stats(byKind('font')),
  modulePreloadPayload: {
    ...stats(preloadJs),
    files: preloadJs
      .sort((a, b) => b.rawBytes - a.rawBytes)
      .map((e) => ({
        name: e.name,
        rawKB: kb(e.rawBytes),
        gzipKB: kb(e.gzipBytes),
        brotliKB: kb(e.brotliBytes),
      })),
  },
  criticalInitialPath: {
    js: stats(criticalJs),
    css: stats(criticalCss),
    combined: stats([...criticalJs, ...criticalCss]),
    files: [...criticalJs, ...criticalCss]
      .sort((a, b) => b.rawBytes - a.rawBytes)
      .map((e) => ({
        name: e.name,
        kind: e.kind,
        modulePreload: e.modulePreload,
        rawKB: kb(e.rawBytes),
        gzipKB: kb(e.gzipBytes),
        brotliKB: kb(e.brotliBytes),
      })),
  },
  fontsAudit: {
    preloadedInIndexHtml: preloadedFonts,
    opendyslexicPreloaded: preloadedFonts.some((f) => f.toLowerCase().includes('opendyslexic')),
    opendyslexicAssets: opendyslexicFonts.map((e) => ({
      name: e.name,
      rawKB: kb(e.rawBytes),
      gzipKB: kb(e.gzipBytes),
      brotliKB: kb(e.brotliBytes),
    })),
  },
  topLazyJs: lazyJs
    .sort((a, b) => b.rawBytes - a.rawBytes)
    .slice(0, 20)
    .map((e) => ({
      name: e.name,
      rawKB: kb(e.rawBytes),
      gzipKB: kb(e.gzipBytes),
      brotliKB: kb(e.brotliBytes),
    })),
  allChunks: entries
    .filter((e) => e.kind === 'js' || e.kind === 'css')
    .sort((a, b) => b.rawBytes - a.rawBytes)
    .map((e) => ({
      name: e.name,
      kind: e.kind,
      critical: e.critical,
      rawKB: kb(e.rawBytes),
      gzipKB: kb(e.gzipBytes),
      brotliKB: kb(e.brotliBytes),
    })),
};

if (process.argv.includes('--table')) {
  console.log('=== Bundle Summary (raw / gzip / brotli) ===');
  console.log(`Total assets (${report.total.count}): ${report.total.rawKB} KB / ${report.total.gzipKB} KB / ${report.total.brotliKB} KB`);
  console.log(`JS all (${report.jsAll.count}): ${report.jsAll.rawKB} KB / ${report.jsAll.gzipKB} KB / ${report.jsAll.brotliKB} KB`);
  console.log(`CSS all (${report.cssAll.count}): ${report.cssAll.rawKB} KB / ${report.cssAll.gzipKB} KB / ${report.cssAll.brotliKB} KB`);
  console.log(`Fonts all (${report.fontsAll.count}): ${report.fontsAll.rawKB} KB / ${report.fontsAll.gzipKB} KB / ${report.fontsAll.brotliKB} KB`);
  console.log(`Initial critical (${report.criticalInitialPath.combined.count}): ${report.criticalInitialPath.combined.rawKB} KB / ${report.criticalInitialPath.combined.gzipKB} KB / ${report.criticalInitialPath.combined.brotliKB} KB`);
  console.log(`Modulepreload JS (${report.modulePreloadPayload.count}): ${report.modulePreloadPayload.rawKB} KB / ${report.modulePreloadPayload.gzipKB} KB / ${report.modulePreloadPayload.brotliKB} KB`);
  console.log(`OpenDyslexic preloaded: ${report.fontsAudit.opendyslexicPreloaded}`);
  console.log('\n--- Critical Initial Files ---');
  for (const f of report.criticalInitialPath.files) {
    console.log(`${f.name.padEnd(36)} ${String(f.rawKB).padStart(7)} KB raw | ${String(f.gzipKB).padStart(6)} KB gz | ${String(f.brotliKB).padStart(6)} KB br`);
  }
  console.log('\n--- Top 15 Lazy JS Chunks ---');
  for (const f of report.topLazyJs.slice(0, 15)) {
    console.log(`${f.name.padEnd(36)} ${String(f.rawKB).padStart(7)} KB raw | ${String(f.gzipKB).padStart(6)} KB gz | ${String(f.brotliKB).padStart(6)} KB br`);
  }
} else {
  console.log(JSON.stringify(report, null, 2));
}
