// Журнал расходов AI (зашифрованное хранилище). Пути/шифрование внедряются.
const path = require('path');

function create({ profileDir, safeStorage, fs }) {
  const ledgerPath = () => path.join(profileDir(), 'ai-ledger.json');

  function ledger() {
    try {
      return JSON.parse(safeStorage.decryptString(fs.readFileSync(ledgerPath())));
    } catch (e) {
      if (e.code !== 'ENOENT') console.warn('AI ledger:', e.message);
      return { entries: [], cache: {} };
    }
  }

  function saveLedger(l) {
    const p = ledgerPath();
    fs.writeFileSync(p + '.tmp', safeStorage.encryptString(JSON.stringify(l)), { mode: 0o600 });
    fs.renameSync(p + '.tmp', p);
  }

  return { ledger, saveLedger };
}

module.exports = { create };
