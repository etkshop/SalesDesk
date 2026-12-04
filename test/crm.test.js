const test = require('node:test');
const assert = require('node:assert');
const crm = require('../crm');

test('validInn принимает корректный и отвергает некорректный ИНН', () => {
  assert.equal(crm.validInn('7707083893'), true);
  assert.equal(crm.validInn('1234567890'), false);
  assert.equal(crm.validInn('123'), false);
  assert.equal(crm.validInn('77070838934'), false);
});

test('extract находит ИНН в тексте', () => {
  assert.deepEqual(crm.extract({ text: 'ИНН 7710000008', requisites: [] }).inns, ['7710000008']);
});

test('weakName распознаёт «пустые» названия', () => {
  assert.equal(crm.weakName('', '7710000008'), true);
  assert.equal(crm.weakName('Ромашка', '7710000008'), false);
});
