const test = require('node:test');
const assert = require('node:assert');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { create } = require('../lib/ai-ledger');

const storage = {
  encryptString: (s) => Buffer.from(s, 'utf8'),
  decryptString: (b) => Buffer.from(b).toString('utf8')
};

test('ledger на отсутствующем файле возвращает пустую структуру', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sd-led-'));
  try {
    const { ledger } = create({ profileDir: () => dir, safeStorage: storage, fs });
    assert.deepEqual(ledger(), { entries: [], cache: {} });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('saveLedger/ledger: round-trip', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sd-led-'));
  try {
    const { ledger, saveLedger } = create({ profileDir: () => dir, safeStorage: storage, fs });
    const l = ledger();
    l.entries.push({ day: '2024-01-01', cost: 1 });
    saveLedger(l);
    assert.equal(ledger().entries.length, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
