// Кэш вложений: запись/чтение/очистка. Пути внедряются фабрикой (root — кэш, tempDir — временный).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { attachmentName } = require('./util');

function create({ root, tempDir }) {
  function attachmentDir(folder, uid, id, index) {
    return path.join(root(), crypto.createHash('sha256').update(JSON.stringify([folder, uid, id, index])).digest('hex'));
  }

  async function cacheAttachments(folder, uid, messageId, attachments, limit = 5 * 1024 * 1024) {
    if (!messageId) return;
    for (const [i, a] of attachments.entries()) {
      if (a.size > limit) continue;
      const dir = attachmentDir(folder, uid, messageId, i);
      await fs.promises.mkdir(dir, { recursive: true, mode: 0o700 });
      const target = path.join(dir, attachmentName(a.filename));
      const tmp = target + '.' + crypto.randomUUID() + '.tmp';
      try {
        await fs.promises.writeFile(tmp, a.content, { mode: 0o600 });
        await fs.promises.rename(tmp, target);
      } finally {
        await fs.promises.rm(tmp, { force: true }).catch(() => {});
      }
    }
  }

  async function cachedAttachment(folder, uid, index, id) {
    if (!id) return null;
    const dir = attachmentDir(folder, uid, id, index);
    try {
      const names = (await fs.promises.readdir(dir)).filter((n) => !n.endsWith('.tmp'));
      if (names.length !== 1) return null;
      const target = path.join(dir, names[0]);
      const st = await fs.promises.stat(target);
      if (!st.isFile() || Date.now() - st.mtimeMs > 7 * 86400000) return null;
      return target;
    } catch {
      return null;
    }
  }

  async function cleanCache() {
    const rootDir = root();
    const entries = [];
    try {
      for (const d of await fs.promises.readdir(rootDir)) {
        const dir = path.join(rootDir, d);
        for (const n of await fs.promises.readdir(dir)) {
          const st = await fs.promises.stat(path.join(dir, n));
          entries.push({ dir, st });
        }
      }
      let total = entries.reduce((a, x) => a + x.st.size, 0);
      for (const x of entries.sort((a, b) => a.st.mtimeMs - b.st.mtimeMs)) {
        if (total > 1024 ** 3 || Date.now() - x.st.mtimeMs > 7 * 86400000) {
          await fs.promises.rm(x.dir, { recursive: true, force: true });
          total -= x.st.size;
        }
      }
    } catch {}
  }

  function cleanAttachmentViews() {
    const rootDir = path.join(tempDir(), 'SalesDesk-attachments');
    try {
      for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
        if (!entry.isDirectory() || !entry.name.startsWith('view-')) continue;
        const dir = path.join(rootDir, entry.name);
        try {
          if (Date.now() - fs.statSync(dir).mtimeMs > 7 * 86400000) fs.rmSync(dir, { recursive: true, force: true });
        } catch {}
      }
    } catch {}
  }

  return { attachmentDir, cacheAttachments, cachedAttachment, cleanCache, cleanAttachmentViews };
}

module.exports = { create };
