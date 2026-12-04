// IPC-домен: прочие команды.
module.exports = function installMisc({ handle, inspectInvoices }) {
handle('inspect',inspectInvoices);
};
