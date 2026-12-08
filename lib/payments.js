// Разбор отчёта о поступлениях ДС (.xlsx/.xls, фолбэк .pdf): извлечение оплат и номеров счетов.
let XLSX=null;function loadXlsx(){if(!XLSX)XLSX=require('xlsx');return XLSX}
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');

function normalizeNumber(raw) {
  const m = String(raw || '').match(/(?:УТ|UT)[ ]?[-]?[ ]?([0-9]{1,6})/i);
  if (!m) return '';
  return 'УТ-' + Number(m[1]);
}

function extractNumbers(text) {
  const out = [];
  const re = /(?:УТ|UT)[ ]?[-]?[ ]?([0-9]{1,6})/gi;
  let m;
  while ((m = re.exec(String(text || '')))) {
    const n = 'УТ-' + Number(m[1]);
    if (out.indexOf(n) < 0) out.push(n);
  }
  return out;
}

function parseXlsx(buffer) {
  const X = loadXlsx();
  const wb = X.read(buffer, { type: 'buffer' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = X.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null });
  const header = (rows[0] || []).map((h) => String(h || ''));
  const find = (name, re) => {
    const exact = header.findIndex((h) => h.trim().toLowerCase() === name.toLowerCase());
    if (exact >= 0) return exact;
    for (let i = 0; i < header.length; i++) if (re.test(header[i])) return i;
    return -1;
  };
  const iAmount = find('Поступление', /Поступление/i);
  const iPurpose = find('Назначение платежа', /Назначение/i);
  const iContractor = find('Контрагент', /^Контрагент/i);
  const iOperation = find('Операция', /Операция/i);
  const iDate = find('Дата по банку', /Дата по банку/i);
  const out = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r] || [];
    const rawAmount = iAmount >= 0 ? row[iAmount] : null;
    const amount = Number(String(rawAmount === null || rawAmount === undefined ? '' : rawAmount).replace(',', '.')) || 0;
    if (amount <= 0) continue;
    const purpose = iPurpose >= 0 ? String(row[iPurpose] || '') : '';
    const operation = iOperation >= 0 ? String(row[iOperation] || '') : '';
    const contractor = iContractor >= 0 ? String(row[iContractor] || '').trim() : '';
    const bankDate = iDate >= 0 ? String(row[iDate] || '') : '';
    out.push({ amount: amount, purpose: purpose, contractor: contractor, operation: operation, bankDate: bankDate, invoices: extractNumbers(purpose) });
  }
  return out;
}

async function parsePdfFile(file) {
  const bin = process.platform === 'win32' ? 'pdftotext.exe' : (['/opt/homebrew/bin/pdftotext', '/usr/local/bin/pdftotext', '/usr/bin/pdftotext'].find((p) => fs.existsSync(p)) || 'pdftotext');
  const { stdout } = await promisify(execFile)(bin, ['-layout', file, '-'], { maxBuffer: 16 * 1024 * 1024, timeout: 30000 });
  const lines = String(stdout || '').split(String.fromCharCode(10)).filter((l) => /оплат|счет|счёт|УТ/i.test(l));
  const out = [];
  for (const line of lines) {
    const invoices = extractNumbers(line);
    if (!invoices.length) continue;
    const am=line.match(/([0-9][0-9 ]*,[0-9]{2})/);out.push({ amount: am?Number(am[1].replace(/ /g,'').replace(',','.')):null, purpose: line.trim(), contractor: '', operation: '', bankDate: '', invoices: invoices });
  }
  return out;
}

async function parseFile(file) {
  if (typeof file !== 'string' || !file) throw Error('Не указан файл');
  const ext = path.extname(file).toLowerCase();
  const buf = await fs.promises.readFile(file);
  if (ext === '.xlsx' || ext === '.xls') return parseXlsx(buf);
  if (ext === '.pdf') return parsePdfFile(file);
  throw Error('Поддерживаются .xlsx/.xls или .pdf');
}

module.exports = { parseFile, parseXlsx, parsePdfFile, normalizeNumber, extractNumbers };
