// IMAP-ядро: соединение с таймаутами + ограничение параллелизма на аккаунт.
// Зависимости внедряются: ImapFlow, getSettings(), accountKey().
const createLimiter = require('./limiter');

function create({ ImapFlow, getSettings, accountKey, maxConnections = 2 }) {
  const runImap = createLimiter(maxConnections);

  function connectRun(fn) {
    return new Promise((resolve, reject) => {
      const s = getSettings();
      if (!s.password) return reject(Error('Введите пароль почты в настройках: сохраненный пароль недоступен'));
      const c = new ImapFlow({
        host: s.imap,
        port: Number(s.ip),
        secure: s.itls,
        auth: { user: s.user, pass: s.password },
        logger: false,
        connectionTimeout: 20000,
        greetingTimeout: 15000,
        socketTimeout: 60000
      });
      c.on('error', (e) => console.warn('IMAP:', e.code || e.message));
      let settle = false;
      const finish = (err, val) => {
        if (settle) return;
        settle = true;
        clearTimeout(timer);
        Promise.resolve(c.logout().catch(() => {})).catch(() => {}).finally(() => { try { c.close(); } catch {} });
        err ? reject(err) : resolve(val);
      };
      const timer = setTimeout(() => finish(Error('IMAP таймаут')), 90000);
      (async () => {
        try {
          await c.connect();
          const r = await fn(c);
          finish(null, r);
        } catch (e) {
          finish(e);
        }
      })();
    });
  }

  function imap(fn) {
    return runImap(accountKey(), () => connectRun(fn));
  }

  return { connectRun, imap };
}

module.exports = { create };
