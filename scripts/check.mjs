import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const skip = new Set(['node_modules', 'dist', '.git', 'unreadable-cache']);
const files = [];

function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(entry.name)) continue;
    const path = dir === '.' ? entry.name : dir + '/' + entry.name;
    if (entry.isDirectory()) walk(path);
    else if (/\.(m?js|cjs)$/.test(entry.name)) files.push(path);
  }
}

walk('.');

let failed = 0;
for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', file], { stdio: 'inherit' });
  if (result.status !== 0) {
    console.error('FAIL ' + file);
    failed++;
  }
}

if (failed) {
  console.error('Проверка не пройдена: ' + failed + ' файл(ов)');
  process.exit(1);
}
console.log('OK: проверено файлов — ' + files.length);
