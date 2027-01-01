import fs from 'fs';
import path from 'path';

const root = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

const exts = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.css', '.json'];

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git' || entry.name === 'target') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const srcFiles = walk(path.join(root, 'src')).filter((f) => exts.includes(path.extname(f)));
const scriptFiles = walk(path.join(root, 'scripts')).filter((f) => exts.includes(path.extname(f)));
const configFiles = ['vite.config.ts', 'eslint.config.js', 'vitest.config.ts', 'index.html']
  .map((f) => path.join(root, f))
  .filter((f) => fs.existsSync(f));

const allScanFiles = [...srcFiles, ...scriptFiles, ...configFiles];
const fileContents = new Map(allScanFiles.map((f) => [f, fs.readFileSync(f, 'utf8')]));
const combinedText = Array.from(fileContents.values()).join('\n');

// 1. Check runtime dependencies usage
const unusedDeps = [];
for (const dep of Object.keys(pkg.dependencies || {})) {
  const escaped = dep.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(['"\`])${escaped}([/'"\`])`);
  if (!re.test(combinedText)) {
    unusedDeps.push(dep);
  }
}

// 2. Check unreferenced files in src/
const importedTargets = new Set();
const entryPoints = new Set([
  path.resolve(root, 'src/main.tsx'),
  path.resolve(root, 'src/vite-env.d.ts'),
  path.resolve(root, 'src/index.css'),
]);

function resolveImport(fromFile, spec) {
  if (!spec.startsWith('.')) return null;
  const base = path.resolve(path.dirname(fromFile), spec);
  const candidates = [
    base,
    ...exts.map((e) => base + e),
    ...exts.map((e) => path.join(base, 'index' + e)),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  }
  return null;
}

const importRe = /(?:from\s+|import\s*\(\s*|import\s+|url\(\s*|new\s+URL\(\s*)['"]([^'"]+)['"]/g;
for (const [file, content] of fileContents.entries()) {
  if (!file.startsWith(path.join(root, 'src')) && path.basename(file) !== 'index.html') continue;
  let m;
  while ((m = importRe.exec(content)) !== null) {
    const resolved = resolveImport(file, m[1]);
    if (resolved) importedTargets.add(resolved);
  }
}

const unreferencedSrcFiles = srcFiles
  .filter((f) => !entryPoints.has(f) && !importedTargets.has(f))
  .filter((f) => !/\.(test|spec)\.(ts|tsx)$/.test(f))
  .filter((f) => !f.endsWith('.d.ts'))
  .map((f) => path.relative(root, f))
  .sort();

const result = {
  scannedFiles: allScanFiles.length,
  srcFiles: srcFiles.length,
  runtimeDependenciesCount: Object.keys(pkg.dependencies || {}).length,
  unusedRuntimeDependencies: unusedDeps,
  unreferencedSrcFiles,
};

console.log(JSON.stringify(result, null, 2));
