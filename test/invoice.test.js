const test = require('node:test');
const assert = require('node:assert');
const { parse } = require('../invoice');

const sample = `Счет на оплату № 123 от 01.01.2024

ООО "Тестовая", ИНН 7710000008, КПП 771001001
Покупатель: ООО "Тестовая"

Итого с НДС: 1 234,56
Всего наименований 1

1 УТ000003707 ВК49-160А У3 220В   2 шт 1000,00`;

test('parse извлекает реквизиты и позиции счёта', () => {
  const invoice = parse(sample);
  assert.equal(invoice.number, '123');
  assert.equal(invoice.date, '01.01.2024');
  assert.equal(invoice.inn, '7710000008');
  assert.equal(invoice.items.length, 1);
  assert.equal(invoice.items[0].qty, '2');
  assert.equal(invoice.sum, 1234.56);
  assert.ok(invoice.hash);
});

test('parse возвращает null для текста без счёта', () => {
  assert.equal(parse('обычное письмо без счёта'), null);
});
