const test = require('node:test');
const assert = require('node:assert');
const { inspectInvoices } = require('../lib/invoice-scan');

test('inspectInvoices игнорирует не-PDF файлы', async () => {
  const result = await inspectInvoices(['a.txt', 'b.jpg']);
  assert.deepEqual(result, []);
});

test('inspectInvoices возвращает запись с ошибкой для недоступного PDF', async () => {
  const result = await inspectInvoices(['/no/such/file.pdf']);
  assert.equal(result.length, 1);
  assert.equal(result[0].file, 'file.pdf');
  assert.ok(result[0].error);
});
