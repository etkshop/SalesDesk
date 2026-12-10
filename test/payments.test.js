const test = require('node:test');
const assert = require('node:assert');
const { buildXlsx } = require('./fixtures/xlsx-fixture');
const { parseXlsx, extractNumbers, normalizeNumber, parseFile } = require('../lib/payments');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

test('extractNumbers и normalizeNumber', () => {
  assert.deepEqual(extractNumbers('Оплата по счету N УТ-2144 от ...; счёт-договор УТ-3497'), ['УТ-2144', 'УТ-3497']);
  assert.equal(normalizeNumber('Сч-Ф.УТ-02862'), 'УТ-2862');
});

test('parseXlsx извлекает оплаты и номера счетов', () => {
  const buf = buildXlsx([
    ['Номер', 'Поступление', 'Назначение платежа', 'Контрагент', 'Операция', 'Дата по банку'],
    ['00УТ-0001', 44000, 'Оплата по счету N УТ-2144 от 12.03.2026', 'ООО Тест', 'Поступление оплаты от клиента', '12.03.2026'],
    ['00УТ-0002', 1000, 'Выплата процентов', 'X', 'Прочее поступление ДС', '12.03.2026']
  ]);
  const rows = parseXlsx(buf);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].amount, 44000);
  assert.deepEqual(rows[0].invoices, ['УТ-2144']);
  assert.equal(rows[0].contractor, 'ООО Тест');
  assert.equal(rows[0].bankDate, '12.03.2026');
  assert.equal(rows[1].amount, 1000);
});

test('parseXlsx: колонки ищутся по заголовку, а не по позиции', () => {
  const buf = buildXlsx([
    ['Дата по банку', 'Контрагент', 'Поступление', 'Назначение платежа'],
    ['01.04.2026', 'ИП Петров', 15500.5, 'по счету УТ-77'],
  ]);
  const rows = parseXlsx(buf);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].amount, 15500.5);
  assert.equal(rows[0].contractor, 'ИП Петров');
  assert.deepEqual(rows[0].invoices, ['УТ-77']);
});

test('parseFile отклоняет бинарный .xls внятной ошибкой', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sd-pay-'));
  const file = path.join(dir, 'report.xls');
  fs.writeFileSync(file, Buffer.concat([Buffer.from([0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1]), Buffer.alloc(2048)]));
  await assert.rejects(() => parseFile(file), /\.xls не поддерживается/);
});

test('parseFile читает .xlsx с диска', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sd-pay-'));
  const file = path.join(dir, 'report.xlsx');
  fs.writeFileSync(file, buildXlsx([
    ['Поступление', 'Назначение платежа', 'Контрагент', 'Дата по банку'],
    [99000, 'оплата УТ-1234', 'ООО Ромашка', '05.05.2026'],
  ]));
  const rows = await parseFile(file);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].amount, 99000);
  assert.deepEqual(rows[0].invoices, ['УТ-1234']);
});

