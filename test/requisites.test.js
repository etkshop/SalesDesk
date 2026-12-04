const test = require('node:test');
const assert = require('node:assert');
const { detectCard, textFrom } = require('../lib/requisites');

test('detectCard распознаёт карточку организации', () => {
  const text = ['Карточка организации', 'Полное наименование: ООО «Ромашка»', 'ИНН: 7707083893', 'КПП: 770701001', 'ОГРН: 1027700132195', 'Юридический адрес: г. Москва, ул. Тверская, 1', 'Тел: +7 (495) 123-45-67'].join(String.fromCharCode(10));
  const c = detectCard(text);
  assert.equal(c.isCard, true);
  assert.equal(c.inn, '7707083893');
  assert.equal(c.kpp, '770701001');
  assert.equal(c.ogrn, '1027700132195');
  assert.ok(c.name && c.name.length > 0);
});

test('detectCard распознаёт латиницу/OCR-варианты', () => {
  const c = detectCard('INN 7707083893 KPP 770701001 OOO Romashka');
  assert.equal(c.isCard, true);
  assert.equal(c.inn, '7707083893');
  assert.equal(c.kpp, '770701001');
});

test('detectCard не срабатывает на обычный текст', () => {
  assert.equal(detectCard('просто письмо без реквизитов').isCard, false);
});

test('textFrom читает текстовый файл', async () => {
  assert.equal(await textFrom('a.txt', Buffer.from('привет')), 'привет');
});
