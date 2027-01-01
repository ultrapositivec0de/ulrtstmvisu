const fs = require('fs');
const { execSync } = require('child_process');

const fontsCss = fs.readFileSync('src/styles/fonts.css', 'utf8');
const regex = /@fontsource\/([^/]+)\/files\/([^'")]*)/g;
let m;
const checked = new Set();
let allFound = true;

while ((m = regex.exec(fontsCss)) !== null) {
  const pkg = '@fontsource/' + m[1];
  const file = 'files/' + m[2];
  const key = pkg + ':' + file;
  if (checked.has(key)) continue;
  checked.add(key);

  try {
    const raw = execSync(`npm pack ${pkg}@latest --dry-run --json`, { encoding: 'utf8' });
    const data = JSON.parse(raw);
    const found = data[0].files.some((f) => f.path === file);
    console.log(`${pkg} ${file}: ${found ? 'FOUND' : 'MISSING'}`);
    if (!found) allFound = false;
  } catch (err) {
    console.error(pkg, err.message);
    allFound = false;
  }
}

console.log('Result:', allFound ? 'ALL_FONTS_MATCH' : 'SOME_MISSING');
