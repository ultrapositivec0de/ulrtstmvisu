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

const srcFiles = walk(path.join(ROOT, 'src'), (f) => /\.(ts|tsx|js|mjs)$/.test(f));
const rustFiles = walk(path.join(ROOT, 'src-tauri'), (f) => /\.(rs|json|toml)$/.test(f));

// 1. Read tauri.conf.json identifier & productName
const tauriConf = JSON.parse(fs.readFileSync(path.join(ROOT, 'src-tauri/tauri.conf.json'), 'utf8'));
const tauriInfo = {
  productName: tauriConf.productName,
  version: tauriConf.version,
  identifier: tauriConf.identifier,
  appSecurity: tauriConf.app?.security,
};

// 2. Scan src-tauri/src/lib.rs for ALL commands, paths, env vars, cache operations
const rustFindings = [];
for (const f of rustFiles) {
  const txt = fs.readFileSync(f, 'utf8');
  const r = rel(f);
  txt.split(/\r?\n/).forEach((line, idx) => {
    if (/cache|data_dir|local_data|config_dir|temp_dir|XDG_|webkit|webview|remove_dir|remove_file|read_dir|AppData|Library\/Caches|Caches|images|thumbnails|IndexedDB|EBWebView|LocalStorage|tauri::command/i.test(line)) {
      rustFindings.push({ file: r, line: idx + 1, text: line.trim().slice(0, 180) });
    }
  });
}

// 3. Scan src/ for ALL IndexedDB DB names, object store names, Cache API names, localStorage keys, sessionStorage keys, Tauri FS/invoke calls
const idbDbs = [];
const cacheApiCalls = [];
const localStorageKeys = new Map();
const sessionStorageKeys = new Map();
const tauriInvokes = [];
const tauriFsOps = [];
const imageCacheRefs = [];

for (const f of srcFiles) {
  const txt = fs.readFileSync(f, 'utf8');
  const r = rel(f);
  const lines = txt.split(/\r?\n/);

  lines.forEach((line, idx) => {
    // IndexedDB / idb-keyval
    if (/indexedDB\.open|createStore\s*\(|DB_NAME|STORE_NAME|CACHE_DB|idb-keyval/i.test(line)) {
      idbDbs.push({ file: r, line: idx + 1, text: line.trim().slice(0, 160) });
    }
    // Cache API / SW
    if (/caches\.(open|delete|keys|match)|serviceWorker|register\(/i.test(line)) {
      cacheApiCalls.push({ file: r, line: idx + 1, text: line.trim().slice(0, 160) });
    }
    // localStorage keys
    for (const m of line.matchAll(/localStorage\.(getItem|setItem|removeItem)\(\s*(['"`])([^'"`]+)\2/g)) {
      const k = m[3];
      if (!localStorageKeys.has(k)) localStorageKeys.set(k, { ops: new Set(), files: new Set() });
      localStorageKeys.get(k).ops.add(m[1]);
      localStorageKeys.get(k).files.add(`${r}:${idx + 1}`);
    }
    // sessionStorage keys
    for (const m of line.matchAll(/sessionStorage\.(getItem|setItem|removeItem)\(\s*(['"`])([^'"`]+)\2/g)) {
      const k = m[3];
      if (!sessionStorageKeys.has(k)) sessionStorageKeys.set(k, { ops: new Set(), files: new Set() });
      sessionStorageKeys.get(k).ops.add(m[1]);
      sessionStorageKeys.get(k).files.add(`${r}:${idx + 1}`);
    }
    // Tauri invoke
    if (/\binvoke\s*[<(]/.test(line) || /nativeService|plugin-fs|BaseDirectory/i.test(line)) {
      tauriInvokes.push({ file: r, line: idx + 1, text: line.trim().slice(0, 160) });
    }
    if (/writeFile|readFile|mkdir|remove\(|BaseDirectory\./i.test(line)) {
      tauriFsOps.push({ file: r, line: idx + 1, text: line.trim().slice(0, 160) });
    }
    // Image storage / blob / data URL / cache duplication
    if (/imageCache|steemimages|cachedUrl|cacheImage|saveImage|data:image|blob:|createObjectURL|profileCache|readerCache|thumbnail/i.test(line)) {
      if (r.includes('Cache') || r.includes('cache') || r.includes('image') || r.includes('Image') || r.includes('native')) {
        imageCacheRefs.push({ file: r, line: idx + 1, text: line.trim().slice(0, 140) });
      }
    }
  });
}

// Check which localStorage keys are set vs removed
const lsSummary = [...localStorageKeys.entries()].map(([key, v]) => ({
  key,
  ops: [...v.ops],
  files: [...v.files],
})).sort((a, b) => a.key.localeCompare(b.key));

const ssSummary = [...sessionStorageKeys.entries()].map(([key, v]) => ({
  key,
  ops: [...v.ops],
  files: [...v.files],
})).sort((a, b) => a.key.localeCompare(b.key));

// Check public/sw.js or manifest if any
const publicFiles = walk(path.join(ROOT, 'public')).map(rel);

const out = {
  tauriInfo,
  publicFiles,
  rustFindings,
  idbDbs,
  cacheApiCalls,
  tauriInvokes,
  tauriFsOps,
  localStorageKeysCount: lsSummary.length,
  localStorageKeys: lsSummary,
  sessionStorageKeysCount: ssSummary.length,
  sessionStorageKeys: ssSummary,
  imageCacheFiles: [...new Set(imageCacheRefs.map((x) => x.file))],
  imageCacheSampleCount: imageCacheRefs.length,
};

fs.writeFileSync(path.join(ROOT, 'fix_test_patcn/out_cache.json'), JSON.stringify(out, null, 2));
console.log('=== CACHE & STORAGE AUDIT SUMMARY ===');
console.log('Tauri:', tauriInfo.productName, tauriInfo.identifier, tauriInfo.version);
console.log('Public files:', publicFiles);
console.log('Rust cache/path lines:', rustFindings.length);
console.log('IndexedDB / idb-keyval lines:', idbDbs.length);
idbDbs.forEach((x) => console.log(`  IDB: ${x.file}:${x.line} -> ${x.text}`));
console.log('Cache API / SW lines:', cacheApiCalls.length);
cacheApiCalls.forEach((x) => console.log(`  SW/CACHE: ${x.file}:${x.line} -> ${x.text}`));
console.log('Tauri invokes/FS refs:', tauriInvokes.length, '| FS ops:', tauriFsOps.length);
tauriFsOps.forEach((x) => console.log(`  FS: ${x.file}:${x.line} -> ${x.text}`));
console.log('localStorage keys:', lsSummary.length, '| sessionStorage keys:', ssSummary.length);
console.log('Image/Cache related files:', out.imageCacheFiles);
