// IPC-домен: импорт отчёта о поступлениях ДС.
const payments = require('../lib/payments');

module.exports = function installPayments({ handle }) {
  handle('paymentsParse', (file) => payments.parseFile(file));
};
