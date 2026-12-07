const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

function loadRegions() {
  const sandbox = {};
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'regions.js'), 'utf8'), sandbox);
  return sandbox;
}

const regions = loadRegions();

test('regionLookup по коду', () => {
  assert.equal(regions.regionLookup('78'), 'Санкт-Петербург');
});

test('assignedManager по региону', () => {
  assert.equal(regions.assignedManager({ region: 'Санкт-Петербург' }), 'Александр');
  assert.equal(regions.assignedManager({ region: 'Москва' }), 'Света и Лиля');
});

test('assignedManager по ИНН (префикс региона)', () => {
  assert.equal(regions.assignedManager({ inn: '6600000000' }), 'Александр');
});

test('assignedManager: неизвестный регион → Не определен', () => {
  assert.equal(regions.assignedManager({ region: 'Несуществующий край' }), 'Не определен');
});

test('assignedManager: переопределение ответственных по регионам', () => {
  regions.regionManagersOverride = { 'Иван': '78 47' };
  assert.equal(regions.assignedManager({ region: 'Санкт-Петербург' }), 'Иван');
  assert.equal(regions.assignedManager({ region: 'Ленинградская область' }), 'Иван');
  regions.regionManagersOverride = null;
  assert.equal(regions.assignedManager({ region: 'Санкт-Петербург' }), 'Александр');
});

test('assignedManager: сокращения регионов (обл/г/респ) и фолбэк по ИНН', () => {
  assert.equal(regions.assignedManager({ region: 'Вологодская обл', inn: '3528234193' }), 'Общий регион');
  assert.equal(regions.assignedManager({ region: 'Саратовская обл', inn: '6450941383' }), 'Александр');
  assert.equal(regions.assignedManager({ region: 'г Москва', inn: '7710431565' }), 'Света и Лиля');
  assert.equal(regions.assignedManager({ region: 'Несуществующий край', inn: '6600000000' }), 'Александр');
});
