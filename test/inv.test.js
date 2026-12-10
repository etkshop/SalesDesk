import { test } from 'node:test';
import assert from 'node:assert';

test('invLastNum: нумерация со ведущими нулями', () => {
  const invLastNum = s=>{const m=String(s||"").match(/[0-9]+/g);return m?String(Number(m[m.length-1])):""};
  
  assert.strictEqual(invLastNum("УТ-000123"), "123");
  assert.strictEqual(invLastNum("УТ-123"), "123");
  assert.strictEqual(invLastNum("УТ-000123") === invLastNum("УТ-123"), true);
});

test('invMatch: совпадение чисел с нулями', () => {
  const invLastNum = s=>{const m=String(s||"").match(/[0-9]+/g);return m?String(Number(m[m.length-1])):""};
  const invMatch = (a,b) => {
    const ka = invLastNum(a), kb = invLastNum(b);
    return !!(ka && kb && ka === kb);
  };
  
  assert.strictEqual(invMatch("УТ-000123", "УТ-123"), true);
  assert.strictEqual(invMatch("УТ-123", "УТ-000123"), true);
});