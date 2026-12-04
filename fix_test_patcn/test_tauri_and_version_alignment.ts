import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');
const readJson = (rel: string) => JSON.parse(read(rel));

// 1. package.json & installed Tauri packages
const pkg = readJson('package.json');
assert.equal(pkg.name, 'ultraeditor', 'package.json name must be ultraeditor');
assert.equal(pkg.version, '4.8.18', 'package.json version must be 4.8.18');
assert.equal(pkg.dependencies['@tauri-apps/api'], '~2.13.0');
assert.equal(pkg.dependencies['@tauri-apps/plugin-dialog'], '~2.9.0');
assert.equal(pkg.dependencies['@tauri-apps/plugin-fs'], '~2.8.0');
assert.equal(pkg.dependencies['@tauri-apps/plugin-os'], '~2.4.0');
assert.equal(pkg.dependencies['@tauri-apps/plugin-shell'], '~2.6.0');
assert.equal(pkg.devDependencies['@tauri-apps/cli'], '~2.13.0');

const installedMap: Record<string, string> = {
  api: '2.13.0',
  cli: '2.13.0',
  'plugin-dialog': '2.9.0',
  'plugin-fs': '2.8.0',
  'plugin-os': '2.4.0',
  'plugin-shell': '2.6.0',
};
for (const [sub, expected] of Object.entries(installedMap)) {
  const modPkg = readJson(`node_modules/@tauri-apps/${sub}/package.json`);
  assert.equal(modPkg.version, expected, `Installed @tauri-apps/${sub} must be ${expected}`);
}

// 2. src-tauri/tauri.conf.json
const tauriConf = readJson('src-tauri/tauri.conf.json');
assert.equal(tauriConf.productName, 'Ultra Steem Editor');
assert.equal(tauriConf.mainBinaryName, 'ultraeditor');
assert.equal(tauriConf.identifier, 'com.ultraeditor.desktop');
assert.equal(tauriConf.version, '4.8.18');
assert.equal(tauriConf.bundle?.publisher, 'UltraEditor');
assert.equal(tauriConf.bundle?.android?.minSdkVersion, 24);
assert.equal(tauriConf.app?.windows?.[0]?.title, 'Ultra Steem Editor');

// 3. src-tauri/Cargo.toml & src/main.rs & src/lib.rs
const cargoToml = read('src-tauri/Cargo.toml');
assert.match(cargoToml, /^name\s*=\s*"ultraeditor"/m);
assert.match(cargoToml, /^version\s*=\s*"4\.8\.18"/m);
assert.match(cargoToml, /^description\s*=\s*"Ultra Steem Editor"/m);
assert.match(cargoToml, /^authors\s*=\s*\["UltraEditor"\]/m);
assert.match(cargoToml, /\[lib\][\s\S]*^name\s*=\s*"ultraeditor_lib"/m);
assert.match(cargoToml, /tauri-build\s*=\s*\{\s*version\s*=\s*"2\.8\.0"/);
assert.match(cargoToml, /tauri\s*=\s*\{\s*version\s*=\s*"2\.13\.0"/);
assert.match(cargoToml, /tauri-plugin-fs\s*=\s*"2\.8\.0"/);
assert.match(cargoToml, /tauri-plugin-dialog\s*=\s*"2\.9\.0"/);
assert.match(cargoToml, /tauri-plugin-os\s*=\s*"2\.4\.0"/);
assert.match(cargoToml, /tauri-plugin-shell\s*=\s*"2\.6\.0"/);

const mainRs = read('src-tauri/src/main.rs');
assert.match(mainRs, /ultraeditor_lib::run\(\);/);

const libRs = read('src-tauri/src/lib.rs');
assert.ok(libRs.includes('"com.ultraeditor.desktop"'));
assert.ok(libRs.includes('"ultraeditor"'));

// 4. Android CI workflows enforce fixed package ID & dynamic APK/AAB naming
const androidWorkflows = [
  '.github/workflows/android-release.yml',
  '.github/workflows/Android_SING_release.yaml',
  '.github/workflows/release.yml',
  '.github/workflows/multibuild.yml',
];
for (const wfPath of androidWorkflows) {
  const wf = read(wfPath);
  assert.ok(wf.includes('Enforce Fixed Android Package ID'), `${wfPath} missing Android ID enforcement step`);
  assert.ok(wf.includes('src-tauri/gen/android/app/build.gradle.kts'), `${wfPath} missing Gradle check`);
  assert.ok(wf.includes('PKG_NAME="${{ steps.package-version.outputs.pkg_name }}"'), `${wfPath} missing dynamic pkg_name APK renaming`);
  assert.ok(wf.includes('steps.package-version.outputs.display_name'), `${wfPath} missing dynamic display_name release title`);
  assert.ok(!wf.includes('name: "Release v'), `${wfPath} must not hardcode static Release v title`);
}

const portableWorkflows = [
  '.github/workflows/desktop-linux.yml',
  '.github/workflows/desktop-windows.yml',
  '.github/workflows/web-release.yml',
  '.github/workflows/neutralino.yml',
  '.github/workflows/2_test_neutralino.yml',
];
for (const wfPath of portableWorkflows) {
  const wf = read(wfPath);
  assert.ok(wf.includes('steps.package-version.outputs.display_name'), `${wfPath} missing dynamic display_name release title`);
  assert.ok(!wf.includes('ultra-steem-editor'), `${wfPath} must not hardcode ultra-steem-editor`);
  assert.ok(!wf.includes('Ultra Steem Editor'), `${wfPath} must not hardcode Ultra Steem Editor`);
}

// 5. Cross-file version 4.8.18 sync + Neutralino internal binary name
const meta = readJson('metadata.json');
assert.equal(meta.name, 'Ultra Steem Editor', 'metadata.json display name must stay untouched');
assert.ok(meta.description.includes('v4.8.18'), 'metadata.json description must mention v4.8.18');

const neuConf = readJson('neutralino-build/neutralino.config.json');
assert.equal(neuConf.applicationId, 'org.ultraeditor.neutralino');
assert.equal(neuConf.version, '4.8.18');
assert.equal(neuConf.cli?.binaryName, 'ultraeditor');

assert.ok(read('public/sw.js').includes("steem-editor-pro-v4.8.18"));
assert.ok(read('src/hooks/usePostSettings.ts').includes("ultrasteemeditor/4.8.18"));
assert.ok(read('src/services/updateCheckService.ts').includes("'4.8.18'"));
assert.ok(read('src/data/changelog.ts').includes('version: "v4.8.18"'));
assert.ok(read('CHANGELOG.md').includes('Version 4.8.18 (ultrasteemeditor/4.8.18)'));

const assetLinks = readJson('public/.well-known/assetlinks.json');
assert.equal(assetLinks[0]?.target?.package_name, 'com.ultraeditor.desktop');

console.log('ALL TAURI & VERSION ALIGNMENT CHECKS PASSED (4.8.18, ultraeditor, com.ultraeditor.desktop)');
