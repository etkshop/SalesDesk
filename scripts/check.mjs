import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';

const skip = new Set(['node_modules', 'dist', '.git', 'unreadable-cache']);
const files = [];
function walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(e.name)) continue;
    const p = dir === '.' ? e.name : dir + '/' + e.name;
    if (e.isDirectory()) walk(p);
    else if (/\.(m?js|cjs)$/.test(e.name)) files.push(p);
  }
}
walk('.');

let failed = 0;
for (const file of files) {
  const res = spawnSync(process.execPath, ['--check', file], { stdio: 'inherit' });
  if (res.status !== 0) { console.error('FAIL ' + file); failed++; }
}

function resolveRel(file, spec) {
  const base = resolve(dirname(file), spec);
  const candidates = [base, base + '.js', base + '.json', base + '.mjs', base + '.cjs', resolve(base, 'index.js')];
  return candidates.some((c) => existsSync(c));
}

let missing = 0;
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  const re = /require\(\s*['"](\.[^'"]+)['"]\s*\)/g;
  let m;
  while ((m = re.exec(text))) {
    if (!resolveRel(file, m[1])) { console.error('MISSING REQUIRE ' + file + ' -> ' + m[1]); missing++; }
  }
}

if (failed || missing) {
  console.error('Проверка не пройдена: файлов с ошибками ' + failed + ', отсутствующих require ' + missing);
  process.exit(1);
}
console.log('OK: проверено файлов — ' + files.length);
