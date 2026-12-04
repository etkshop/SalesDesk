const test = require('node:test');
const assert = require('node:assert');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { openDatabase } = require('../database');

const storage = {
  isEncryptionAvailable: () => true,
  encryptString: (value) => Buffer.from(value, 'utf8'),
  decryptString: (buffer) => Buffer.from(buffer).toString('utf8')
};

test('record/setRecord и patch/load работают', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sd-db-'));
  try {
    const db = openDatabase(dir, storage, false);
    db.setRecord('rules', [{ id: 1 }]);
    assert.deepEqual(db.record('rules'), [{ id: 1 }]);
    db.patch([[null, 'meta1', { a: 1 }, false], ['rows', 'INBOX', [{ uid: 1, date: new Date().toISOString() }], false]]);
    const data = db.load();
    assert.deepEqual(data.meta1, { a: 1 });
    assert.equal(data.rows.INBOX.length, 1);
    assert.equal(data.rows.INBOX[0].uid, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
