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
  assert.deepEqual(c.names.sort(), ['invoiceCustomizationDelete', 'invoiceCustomizationList', 'invoiceCustomizationSave', 'processInvoiceWithCustomization']);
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
