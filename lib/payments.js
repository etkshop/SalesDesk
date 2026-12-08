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
const bin = process.platform === "win32" ? "pdftotext.exe" : (["/opt/homebrew/bin/pdftotext", "/usr/local/bin/pdftotext", "/usr/bin/pdftotext"].find(function(p){return fs.existsSync(p)}) || "pdftotext");
const r = await promisify(execFile)(bin, ["-layout", file, "-"], { maxBuffer: 32 * 1024 * 1024, timeout: 30000 });
const NL = String.fromCharCode(10);
const lines = String(r.stdout || "").split(NL);
const amtRe = /([0-9]{1,3}(?: [0-9]{3})*,[0-9]{2})/;
const rows = []; const purposes = []; const contractors = [];
for (const line of lines) {
  if (line.indexOf("Нет   00УТ-") === 0) { const m = line.match(amtRe); rows.push({ amount: m ? Number(m[1].split(" ").join("").split(",").join(".")) : null }); continue; }
  if (line.indexOf("RUB      ") === 0) { purposes.push(line.slice(9).trim()); continue; }
  const c = line.match(/^(.+?)\s{2,}(.+?)\s{2,}([0-9]+)\s+([0-9]{2}\.[0-9]{2}\.[0-9]{4})$/);
  if (c) { contractors.push({ name: c[1].trim(), operation: c[2].trim(), bankDate: c[4] }); continue; }
}
const out = [];
for (let i = 0; i < purposes.length; i++) {
  const purpose = purposes[i] || "";
  const invoices = extractNumbers(purpose);
  if (invoices.length === 0) continue;
  const mm = purpose.match(/Сумма\s*([0-9][0-9 ]*[.,-][0-9]{2})/);
  const amount = mm ? Number(mm[1].split(" ").join("").split(",").join(".").split("-").join(".")) : null;
  const co = (contractors.length === purposes.length && contractors[i]) ? contractors[i] : { name: "", operation: "", bankDate: "" };
  out.push({ amount: amount, purpose: purpose, contractor: co.name, operation: co.operation, bankDate: co.bankDate, invoices: invoices });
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
