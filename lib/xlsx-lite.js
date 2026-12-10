// Минимальный читатель XLSX без внешних зависимостей: ZIP + XML.
// Сценарии: табличные строки (банковская выписка) и простой текст (карточка реквизитов).
// Защита: лимиты на число записей, размер таблицы и общий объём распаковки (zip-bomb); на диск не пишем.
const zlib = require('zlib');

const MAX_ENTRIES = 400;
const MAX_SHEET_BYTES = 12 * 1024 * 1024;
const MAX_TOTAL_BYTES = 40 * 1024 * 1024;

function findEndOfCentral(buffer) {
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) return i;
  }
  return -1;
}

function zipEntries(buffer) {
  if (!buffer || buffer.length < 22) throw Error('Файл слишком мал для XLSX');
  const eocd = findEndOfCentral(buffer);
  if (eocd < 0) throw Error('Некорректный XLSX (нет центрального каталога)');
  const count = buffer.readUInt16LE(eocd + 10);
  let offset = buffer.readUInt32LE(eocd + 16);
  const out = [];
  for (let n = 0; n < Math.min(count, MAX_ENTRIES); n++) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== 0x02014b50) break;
    const method = buffer.readUInt16LE(offset + 10);
    const compressed = buffer.readUInt32LE(offset + 20);
    const size = buffer.readUInt32LE(offset + 24);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const local = buffer.readUInt32LE(offset + 42);
    const name = buffer.toString('utf8', offset + 46, offset + 46 + nameLength);
    out.push({ name, method, compressed, size, local });
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return out;
}

function readEntry(buffer, entry) {
  if (entry.local + 30 > buffer.length) return null;
  if (buffer.readUInt32LE(entry.local) !== 0x04034b50) return null;
  const nameLength = buffer.readUInt16LE(entry.local + 26);
  const extraLength = buffer.readUInt16LE(entry.local + 28);
  const start = entry.local + 30 + nameLength + extraLength;
  const raw = buffer.subarray(start, start + entry.compressed);
  if (entry.method === 0) return Buffer.from(raw);
  if (entry.method === 8) return zlib.inflateRawSync(raw, { maxOutputLength: MAX_SHEET_BYTES });
  return null;
}

function safeCodePoint(code) {
  try { return String.fromCodePoint(code); } catch { return ''; }
}

function decodeEntities(value) {
  return String(value)
    .replace(/_x000D_/g, '')
    .replace(/&#x([0-9a-fA-F]+);/g, (m, hex) => safeCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (m, dec) => safeCodePoint(Number(dec)))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

// Внутри <si> rich text состоит из нескольких <r><t>, поэтому склеиваем все <t>.
function texts(fragment) {
  const parts = [];
  for (const match of fragment.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)) parts.push(decodeEntities(match[1]));
  return parts.join('');
}

function sharedStrings(xml) {
  if (!xml) return [];
  const out = [];
  for (const item of xml.matchAll(/<si>([\s\S]*?)<\/si>/g)) out.push(texts(item[1]));
  return out;
}

function columnIndex(reference) {
  const letters = String(reference || '').match(/^([A-Za-z]+)/);
  if (!letters) return -1;
  let index = 0;
  for (const ch of letters[1].toUpperCase()) index = index * 26 + (ch.charCodeAt(0) - 64);
  return index - 1;
}

function sheetRows(xml, strings) {
  if (!xml) return [];
  const rows = [];
  for (const rowMatch of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>|<row[^>]*\/>/g)) {
    const body = rowMatch[1] || '';
    const cells = [];
    for (const cell of body.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cell[1] || '';
      const inner = cell[2] || '';
      const ref = (attrs.match(/r="([A-Za-z]+\d+)"/) || [])[1] || '';
      const type = (attrs.match(/t="([^"]+)"/) || [])[1] || '';
      let value = null;
      if (type === 'inlineStr') value = texts(inner);
      else {
        const raw = (inner.match(/<v[^>]*>([\s\S]*?)<\/v>/) || [])[1];
        if (raw === undefined) value = null;
        else if (type === 's') value = strings[Number(raw)] ?? '';
        else if (type === 'str') value = decodeEntities(raw);
        else if (type === 'b') value = raw === '1';
        else if (type === 'e') value = decodeEntities(raw);
        else {
          const num = Number(raw);
          value = Number.isFinite(num) ? num : decodeEntities(raw);
        }
      }
      const target = columnIndex(ref);
      const at = target >= 0 ? target : cells.length;
      while (cells.length < at) cells.push(null);
      cells[at] = value;
    }
    rows.push(cells);
  }
  return rows;
}
function sheetOrder(workbookXml, relsXml) {
  const rels = {};
  if (relsXml) {
    for (const m of relsXml.matchAll(/<Relationship[^>]*Id="([^"]+)"[^>]*Target="([^"]+)"/g)) rels[m[1]] = m[2];
  }
  const names = [];
  if (workbookXml) {
    for (const m of workbookXml.matchAll(/<sheet\b[^>]*>/g)) {
      const tag = m[0];
      const name = (tag.match(/name="([^"]*)"/) || [])[1] || '';
      const rid = (tag.match(/r:id="([^"]*)"/) || [])[1] || '';
      let target = String(rels[rid] || '').replace(/^\/+/, '');
      if (target && !target.startsWith('xl/')) target = 'xl/' + target;
      names.push({ name: decodeEntities(name), path: target });
    }
  }
  return names;
}

function readWorkbook(buffer) {
  const entries = zipEntries(buffer);
  const wanted = new Map();
  for (const e of entries) {
    if (/^xl\/(sharedStrings|workbook)\.xml$/.test(e.name)
      || /^xl\/_rels\/workbook\.xml\.rels$/.test(e.name)
      || /^xl\/worksheets\/[^/]+\.xml$/.test(e.name)) wanted.set(e.name, e);
  }
  let total = 0;
  const text = (name) => {
    const entry = wanted.get(name);
    if (!entry || entry.size > MAX_SHEET_BYTES) return '';
    try {
      const data = readEntry(buffer, entry);
      if (!data) return '';
      total += data.length;
      if (total > MAX_TOTAL_BYTES) throw Error('XLSX распакован слишком большим');
      return data.toString('utf8');
    } catch (error) {
      if (/распакован/.test(error.message)) throw error;
      return '';
    }
  };

  const strings = sharedStrings(text('xl/sharedStrings.xml'));
  const order = sheetOrder(text('xl/workbook.xml'), text('xl/_rels/workbook.xml.rels'));
  const sheetFiles = [...wanted.keys()]
    .filter((n) => /^xl\/worksheets\/[^/]+\.xml$/.test(n))
    .sort((a, b) => Number((a.match(/(\d+)/) || [0, 0])[1]) - Number((b.match(/(\d+)/) || [0, 0])[1]));

  const used = new Set();
  const sheets = [];
  for (const item of order) {
    const byPath = sheetFiles.find((f) => f === item.path);
    const found = byPath || sheetFiles.filter((f) => !used.has(f))[0];
    if (!found || used.has(found)) continue;
    used.add(found);
    sheets.push({ name: item.name || found.split('/').pop(), rows: sheetRows(text(found), strings) });
  }
  for (const file of sheetFiles) {
    if (used.has(file)) continue;
    sheets.push({ name: file.split('/').pop(), rows: sheetRows(text(file), strings) });
  }
  if (!sheets.length) sheets.push({ name: 'Sheet1', rows: [] });
  return sheets;
}

// Листы -> текст построчно (аналог sheet_to_csv с FS=' ').
function toText(buffer, separator) {
  const sep = separator || ' ';
  const lines = [];
  for (const sheet of readWorkbook(buffer)) {
    for (const row of sheet.rows) {
      const cells = row.map((c) => (c === null || c === undefined ? '' : String(c))).join(sep).trim();
      if (cells) lines.push(cells);
    }
  }
  return lines.join('\n');
}

function firstSheetRows(buffer) {
  const sheets = readWorkbook(buffer);
  return sheets[0] ? sheets[0].rows : [];
}

function isZip(buffer) {
  return !!buffer && buffer.length > 4 && buffer[0] === 0x50 && buffer[1] === 0x4B;
}

// D0 CF 11 E0 — старый бинарный формат .xls (OLE compound), он не является ZIP.
function isOle2(buffer) {
  return !!buffer && buffer.length > 4 && buffer[0] === 0xD0 && buffer[1] === 0xCF && buffer[2] === 0x11 && buffer[3] === 0xE0;
}

module.exports = { readWorkbook, toText, firstSheetRows, sheetRows, sharedStrings, columnIndex, decodeEntities, isZip, isOle2 };


