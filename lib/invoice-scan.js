// Извлечение и разбор счетов из PDF (требуется Poppler/pdftotext).
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');
const { parse } = require('../invoice');

async function inspectInvoices(files) {
  const result = [];
  for (const f of files.filter((x) => String(x).toLowerCase().endsWith('.pdf'))) {
    try {
      const bin = process.platform === 'win32' ? 'pdftotext.exe' : (['/opt/homebrew/bin/pdftotext', '/usr/local/bin/pdftotext', '/usr/bin/pdftotext'].find((x) => fs.existsSync(x)) || 'pdftotext');
      const { stdout } = await promisify(execFile)(bin, ['-layout', f, '-'], { maxBuffer: 8 * 1024 * 1024, timeout: 30000 });
      const invoice = parse(stdout);
      result.push({ file: path.basename(f), invoice, marked: require('../marked').hits(invoice) });
    } catch (error) {
      const message = error.code === 'ENOENT'
        ? (process.platform === 'win32' ? 'Установите Poppler и добавьте папку с pdftotext.exe в PATH.' : 'Установите poppler: brew install poppler')
        : error.message;
      result.push({ file: path.basename(f), error: message });
    }
  }
  return result;
}

module.exports = { inspectInvoices };
