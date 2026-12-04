const test = require('node:test');
const assert = require('node:assert');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { create } = require('../lib/attachments');

test('cacheAttachments и cachedAttachment: запись и чтение', async () => {
  const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sd-att-'));
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sd-tmp-'));
  const att = create({ root: () => cacheDir, tempDir: () => tempDir });
  try {
    await att.cacheAttachments('INBOX', 1, 'mid-1', [{ filename: 'file.pdf', size: 10, content: Buffer.from('hello') }]);
    const stored = await att.cachedAttachment('INBOX', 1, 0, 'mid-1');
    assert.ok(stored && fs.existsSync(stored));
    assert.equal(fs.readFileSync(stored, 'utf8'), 'hello');
    assert.equal(await att.cachedAttachment('INBOX', 1, 0, ''), null);
  } finally {
    fs.rmSync(cacheDir, { recursive: true, force: true });
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
