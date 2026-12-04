const test = require('node:test');
const assert = require('node:assert');

const installInvoices = require('../ipc/invoices');
const installAI = require('../ipc/ai');
const installSearch = require('../ipc/search');
const installMailActions = require('../ipc/mail-actions');

function collector() {
  const names = [];
  return { handle: (n) => names.push(n), names };
}

test('ipc/invoices регистрирует каналы правил счетов', () => {
  const c = collector();
  installInvoices({ handle: c.handle, db: () => ({}), invoiceCustomization: {} });
  assert.deepEqual(c.names.sort(), ['invoiceCustomizationDelete', 'invoiceCustomizationList', 'invoiceCustomizationSave', 'invoiceExportCsv', 'processInvoiceWithCustomization']);
});

test('ipc/ai регистрирует AI-каналы', () => {
  const c = collector();
  installAI({ handle: c.handle, settings: () => ({}), safeStorage: {}, fs: {}, crypto: {}, ledger: () => ({}), saveLedger: () => {}, aiFile: () => 'x', prices: {} });
  for (const name of ['aiKey', 'catalog', 'usage', 'analyze', 'aiClassifyContact']) {
    assert.ok(c.names.includes(name), 'нет канала ' + name);
  }
});

test('ipc/search регистрирует searchMail', () => {
  const c = collector();
  installSearch({ handle: c.handle });
  assert.deepEqual(c.names, ['searchMail']);
});

test('ipc/mail-actions регистрирует каналы действий', () => {
  const c = collector();
  installMailActions({ handle: c.handle });
  assert.deepEqual(c.names.sort(), ['flag', 'move', 'otherFolders', 'transfer']);
});

const installCache = require('../ipc/cache');
const installSettings = require('../ipc/settings');
const installCrm = require('../ipc/crm');
const installMisc = require('../ipc/misc');
const installMailRead = require('../ipc/mail-read');
const installMailOps = require('../ipc/mail-ops');

test('ipc/cache регистрирует каналы кэша', () => {
  const c = collector();
  installCache({ handle: c.handle, db: () => ({}) });
  assert.deepEqual(c.names.sort(), ['cacheGet', 'cachePut', 'cachedBody']);
});

test('ipc/settings регистрирует каналы настроек', () => {
  const c = collector();
  installSettings({ handle: c.handle });
  assert.deepEqual(c.names.sort(), ['save', 'settings']);
});

test('ipc/crm регистрирует backup и dadata', () => {
  const c = collector();
  installCrm({ handle: c.handle, getWin: () => ({}) });
  assert.deepEqual(c.names.sort(), ['backup', 'dadata']);
});

test('ipc/misc регистрирует inspect', () => {
  const c = collector();
  installMisc({ handle: c.handle });
  assert.deepEqual(c.names, ['inspect']);
});

test('ipc/mail-read регистрирует каналы чтения', () => {
  const c = collector();
  installMailRead({ handle: c.handle });
  assert.deepEqual(c.names.sort(), ['folders', 'messages', 'prefetch', 'read']);
});

test('ipc/mail-ops регистрирует почтовые операции', () => {
  const c = collector();
  installMailOps({ handle: c.handle });
  assert.deepEqual(c.names.sort(), ['archiveSent', 'attachment', 'pick', 'scanInvoices', 'send', 'switchAccount']);
});

