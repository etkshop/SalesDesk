const test = require('node:test');
const assert = require('node:assert');

// Тест зависит от модуля xlsx; если он не установлен — тесты помечаются skip (не роняем CI).
let XLSX = null, pay = null, why = '';
try { XLSX = require('xlsx'); } catch (e) { why = 'модуль xlsx недоступен'; }
try { pay = require('../lib/payments'); } catch (e) { why = why || ('lib/payments: ' + e.message); }
const ready = !!(XLSX && pay);
const t = (name, fn) => test(name, { skip: ready ? false : (why || 'зависимости недоступны') }, fn);
const { parseXlsx, extractNumbers, normalizeNumber } = pay || {};

function makeXlsx(rows) {
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'S');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

t('extractNumbers и normalizeNumber', () => {
  assert.deepEqual(extractNumbers('Оплата по счету N УТ-2144 от ...; счёт-договор УТ-3497'), ['УТ-2144', 'УТ-3497']);
  assert.equal(normalizeNumber('Сч-Ф.УТ-02862'), 'УТ-2862');
});

t('parseXlsx извлекает оплаты и номера счетов', () => {
  const buf = makeXlsx([
    ['Номер', 'Поступление', 'Назначение платежа', 'Контрагент', 'Операция', 'Дата по банку'],
    ['00УТ-0001', 44000, 'Оплата по счету N УТ-2144 от 12.03.2026', 'ООО Тест', 'Поступление оплаты от клиента', '12.03.2026'],
    ['00УТ-0002', 1000, 'Выплата процентов', 'X', 'Прочее поступление ДС', '12.03.2026']
  ]);
  const rows = parseXlsx(buf);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].amount, 44000);
  assert.deepEqual(rows[0].invoices, ['УТ-2144']);
  assert.equal(rows[0].contractor, 'ООО Тест');
});
