const test = require('node:test');
const assert = require('node:assert');
const ic = require('../invoice-customization');

test('checkInvoiceItems: поиск по строке счёта', () => {
  assert.equal(ic.checkInvoiceItems('Счёт ... Реле РЭО-401 ...', 'реле рэо-401'), true);
  assert.equal(ic.checkInvoiceItems('нет совпадений', 'реле'), false);
});

test('processInvoiceSettings по объекту счёта', () => {
  const invoice = { number: '1', items: [{ code: 'X', name: 'Реле РЭО-401' }] };
  const result = ic.processInvoiceSettings(invoice, [{ enabled: true, itemNames: 'реле рэо-401', insertionText: 'T', attachmentFile: 'f.pdf' }]);
  assert.deepEqual(result, { insertText: 'T', attachmentFile: 'f.pdf' });
});

test('normalizeList разбирает запятые и точки с запятой', () => {
  assert.deepEqual(ic.normalizeList('a, b; c'), ['a', 'b', 'c']);
});

test('round-trip хранения правил через record/setRecord', () => {
  const memory = {};
  const db = {
    record: (name) => (name in memory ? memory[name] : null),
    setRecord: (name, value, remove) => { if (remove) delete memory[name]; else memory[name] = value; }
  };
  assert.equal(ic.saveInvoiceCustomizations(db, [{ id: 1, itemNames: 'реле' }]), true);
  assert.deepEqual(ic.getInvoiceCustomizations(db), [{ id: 1, itemNames: 'реле' }]);
});
