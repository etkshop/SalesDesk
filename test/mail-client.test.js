const test = require('node:test');
const assert = require('node:assert');
const { create } = require('../lib/mail-client');

function fakeImap() {
  return class FakeImapFlow {
    constructor(options) { this.options = options; }
    on() {}
    async connect() {}
    async logout() {}
    close() {}
  };
}

test('connectRun передаёт настройки в соединение и возвращает результат', async () => {
  let seen = null;
  const Fake = fakeImap();
  const mc = create({ ImapFlow: class extends Fake { constructor(o) { super(o); seen = o; } }, getSettings: () => ({ password: 'p', imap: 'host', ip: 993, itls: true, user: 'u' }), accountKey: () => 'sales' });
  const value = await mc.connectRun(async () => 42);
  assert.equal(value, 42);
  assert.equal(seen.host, 'host');
  assert.equal(seen.connectionTimeout, 20000);
  assert.equal(seen.socketTimeout, 60000);
});

test('connectRun отклоняет без пароля', async () => {
  const mc = create({ ImapFlow: fakeImap(), getSettings: () => ({ password: '' }), accountKey: () => 'sales' });
  await assert.rejects(mc.connectRun(async () => 1), /пароль/);
});

test('imap подключается и передаёт клиента в задачу', async () => {
  const mc = create({ ImapFlow: fakeImap(), getSettings: () => ({ password: 'p', ip: 993 }), accountKey: () => 'mail' });
  let client = null;
  const result = await mc.imap(async (c) => { client = c; return 'ok'; });
  assert.equal(result, 'ok');
  assert.ok(client, 'клиент должен быть передан в задачу');
});
