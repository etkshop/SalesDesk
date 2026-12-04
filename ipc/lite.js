// Лёгкий второй ящик: только приём/чтение/перенос в Sales. Без обработки.
const { simpleParser } = require('mailparser');

module.exports = function installLite({ handle, lite, imap }) {
  handle('liteAvailable', () => { try { return !!lite.configured(); } catch { return false; } });

  handle('liteFolders', () => lite.client(async (c) => (await c.list()).map((x) => ({ path: x.path, name: x.name, specialUse: x.specialUse }))));

  handle('liteMessages', (folder) => lite.client(async (c) => {
    const lock = await c.getMailboxLock(folder, { readOnly: true });
    try {
      const ids = await c.search({ all: true }, { uid: true });
      const rows = [];
      if (ids.length) for await (const m of c.fetch(ids.slice(-300), { uid: true, envelope: true }, { uid: true })) {
        const e = m.envelope || {};
        rows.push({ uid: m.uid, messageId: e.messageId, subject: e.subject || '(Без темы)', from: e.from?.[0]?.name || e.from?.[0]?.address || '', address: e.from?.[0]?.address || '', date: e.date });
      }
      return rows.reverse();
    } finally { lock.release(); }
  }));

  handle('liteRead', (folder, uid) => lite.client(async (c) => {
    const lock = await c.getMailboxLock(folder, { readOnly: true });
    try {
      const m = await c.fetchOne(uid, { source: true }, { uid: true });
      if (!m) throw Error('Письмо не найдено');
      const p = await simpleParser(m.source);
      return { subject: p.subject || '', from: p.from?.text || '', date: p.date, text: p.text || '' };
    } finally { lock.release(); }
  }));

  handle('liteMoveToSales', (folder, uid, target) => lite.client(async (c) => {
    const lock = await c.getMailboxLock(folder, { readOnly: false });
    try {
      const m = await c.fetchOne(uid, { source: true }, { uid: true });
      if (!m?.source) throw Error('Письмо не найдено');
      const ok = await imap((sc) => sc.append(target || 'INBOX', m.source));
      if (!ok) throw Error('Sales не подтвердил загрузку письма');
      await c.messageDelete(uid, { uid: true });
    } finally { lock.release(); }
    return true;
  }));
};
