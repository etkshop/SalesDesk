// Извлечение текста из вложений разных форматов + подтверждение «это карточка организации».
const fs = require('fs');

function extOf(name) { const s = String(name || '').toLowerCase(); const i = s.lastIndexOf('.'); return i < 0 ? '' : s.slice(i + 1); }

let ocrWorker = null;
async function ocrText(buffer) {
  const { createWorker } = require('tesseract.js');
  if (!ocrWorker) {
    try { ocrWorker = await createWorker(['rus', 'eng']); }
    catch { ocrWorker = await createWorker('rus+eng'); }
  }
  const result = await ocrWorker.recognize(Buffer.from(buffer));
  return (result && result.data && result.data.text) || '';
}

async function textFrom(filename, content) {
  const e = extOf(filename);
  const buf = Buffer.from(content || []);
  if (!buf.length) return '';
  try {
    if (e === 'docx') { const mammoth = require('mammoth'); const r = await mammoth.extractRawText({ buffer: buf }); return r.value || ''; }
    if (e === 'doc') { const WordExtractor = require('word-extractor'); const doc = await new WordExtractor().extract(buf); return doc.getBody() || ''; }
    if (e === 'xls' || e === 'xlsx') { const xlsx = require('xlsx'); const book = xlsx.read(buf, { type: 'buffer' }); return book.SheetNames.map(function (n) { return xlsx.utils.sheet_to_csv(book.Sheets[n], { FS: ' ' }); }).join(String.fromCharCode(10)); }
    if (e === 'pdf') { const pdf = require('pdf-parse'); const data = await pdf(buf); return data.text || ''; }
    if (e === 'rtf' || e === 'txt' || e === 'csv') { return buf.toString('utf8'); }
    if (['png', 'jpg', 'jpeg', 'tiff', 'tif', 'bmp', 'webp'].indexOf(e) >= 0) { return await ocrText(buf); }
  } catch (error) { console.warn('Requisites parse:', filename, error.message); }
  return '';
}

function linesOf(text) { return String(text || '').split(String.fromCharCode(10)).map(function (s) { return s.trim(); }).filter(Boolean); }
function afterLabel(label, line) { const i = line.indexOf(label); if (i < 0) return ''; return line.slice(i + label.length).replace(/^[^0-9A-Za-zА-Яа-я]+/, '').trim(); }

function detectCard(text) {
  const raw = String(text || '');
  const t = raw.replace(/[ ]+/g, ' ');
  const inn = (t.match(/ИНН[^0-9]{0,6}([0-9]{10}|[0-9]{12})(?![0-9])/i) || [])[1] || '';
  const kpp = (t.match(/КПП[^0-9]{0,6}([0-9]{9})(?![0-9])/i) || [])[1] || '';
  const ogrn = (t.match(/ОГРН(?:ИП)?[^0-9]{0,6}([0-9]{13}|[0-9]{15})(?![0-9])/i) || [])[1] || '';
  const hasName = /Полное наименование|Наименование организации|Юридический адрес|Юр[.]?[ ]?адрес/i.test(t);
  if (!inn || !(kpp || ogrn || hasName)) return { isCard: false };
  let name = '';
  for (const line of linesOf(raw)) {
    const v = afterLabel('Полное наименование', line) || afterLabel('Наименование организации', line);
    if (v) { name = v; break; }
  }
  if (!name) {
    const m = t.match(/(?:ООО|АО|ПАО|ЗАО|ОАО)[ ]*[«"][^»"]+[»"]/u);
    if (m) name = m[0];
  }
  let address = '';
  for (const line of linesOf(raw)) {
    const v = afterLabel('Юридический адрес', line) || afterLabel('Юр. адрес', line);
    if (v) { address = v; break; }
  }
  name=String(name||'').replace(/^["'«]+/, '').replace(/["'»]+$/, '').trim();
  address=String(address||'').replace(/^["'«]+/, '').replace(/["'»]+$/, '').trim();
  const phone = (t.match(/([+]7|8)(?:[ ().-]*[0-9]){10}/) || [])[0] || '';
  return { isCard: true, inn: inn, kpp: kpp, ogrn: ogrn, name: name, address: address, phone: phone };
}

const CANDIDATE = /реквизит|карточк|анкет|requisit|карт/i;
const OFFICE = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'rtf', 'txt', 'csv'];
const IMAGE = ['png', 'jpg', 'jpeg', 'tiff', 'tif', 'bmp', 'webp'];

async function extractRequisites(attachments, options) {
  const opts = options || {};
  const limit = opts.limit || 5000000;
  const maxFiles = opts.maxFiles || 8;
  const out = [];
  for (const a of attachments || []) {
    if (out.length >= maxFiles) break;
    const name = a.filename || a.name || 'attachment';
    const size = a.size || (a.content ? a.content.length : 0);
    if (size > limit) continue;
    const e = extOf(name);
    const byName = CANDIDATE.test(name);
    const office = OFFICE.indexOf(e) >= 0 && size <= 2000000;
    const image = IMAGE.indexOf(e) >= 0;
    if (!byName && !office) continue;
    if (image && !byName) continue;
    const text = await textFrom(name, a.content);
    if (!text) continue;
    const card = detectCard(text);
    if (card.isCard || byName) out.push({ name: name, text: text.slice(0, 40000), fields: card.isCard ? card : null, isCard: !!card.isCard });
  }
  return out;
}

module.exports = { textFrom, detectCard, extractRequisites };
