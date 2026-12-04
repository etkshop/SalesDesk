const test = require('node:test');
const assert = require('node:assert');
const { matches, sameId } = require('../search');

test('matches: подстрока без режима номера', () => {
  assert.equal(matches('счет', 'Ваш Счет готов', false), true);
});

test('matches: режим номера учитывает границы числа', () => {
  assert.equal(matches('123', 'счёт №123 от 01.01', true), true);
  assert.equal(matches('123', 'счёт 1234 от 01.01', true), false);
});

test('sameId игнорирует угловые скобки и пробелы', () => {
  assert.equal(sameId('<a@b>', ' a@b '), true);
  assert.equal(sameId('<a@b>', 'c@d'), false);
});
