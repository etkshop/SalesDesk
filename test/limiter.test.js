const test = require('node:test');
const assert = require('node:assert');
const createLimiter = require('../lib/limiter');

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('не превышает лимит и сохраняет порядок очереди', async () => {
  const run = createLimiter(2);
  let active = 0;
  let maxSeen = 0;
  const task = (id) => async () => { active++; maxSeen = Math.max(maxSeen, active); await wait(20); active--; return id; };
  const results = await Promise.all([1, 2, 3, 4, 5].map((i) => run('k', task(i))));
  assert.deepEqual(results, [1, 2, 3, 4, 5]);
  assert.ok(maxSeen <= 2, 'максимум одновременных = ' + maxSeen);
});

test('ошибка задачи не ломает очередь', async () => {
  const run = createLimiter(1);
  const ok = run('k', async () => 'ok');
  const bad = run('k', async () => { throw new Error('boom'); });
  await assert.rejects(bad, /boom/);
  assert.equal(await ok, 'ok');
});

test('разные ключи обрабатываются независимо', async () => {
  const run = createLimiter(1);
  let a = 0, b = 0;
  const p1 = run('a', async () => { a++; await wait(10); return a; });
  const p2 = run('b', async () => { b++; await wait(10); return b; });
  await Promise.all([p1, p2]);
  assert.deepEqual([a, b], [1, 1]);
});
