const test = require('node:test');
const assert = require('node:assert');
const { firstSheetRows, toText, readWorkbook, columnIndex, decodeEntities } = require('../lib/xlsx-lite');

// --- сборка минимального XLSX (ZIP, метод store) прямо в памяти ---
function crc32(buf) {
  if (!crc32.table) {
    crc32.table = [];
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      crc32.table[n] = c >>> 0;
    }
  }
  let crc = 0xFFFFFFFF;
  for (const b of buf) crc = crc32.table[(crc ^ b) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function zip(files) {
  const parts = [], central = [];
  let offset = 0;
  for (const f of files) {
    const name = Buffer.from(f.name, 'utf8');
    const data = Buffer.from(f.data, 'utf8');
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    parts.push(local, name, data);

    const head = Buffer.alloc(46);
    head.writeUInt32LE(0x02014b50, 0);
    head.writeUInt16LE(20, 4);
    head.writeUInt16LE(20, 6);
    head.writeUInt32LE(crc, 16);
    head.writeUInt32LE(data.length, 20);
    head.writeUInt32LE(data.length, 24);
    head.writeUInt16LE(name.length, 28);
    head.writeUInt32LE(offset, 42);
    central.push(head, name);

    offset += 30 + name.length + data.length;
  }
  const centralSize = central.reduce((a, b) => a + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, ...central, end]);
}

const strings = ['Поступление', 'Назначение платежа', 'Контрагент', 'ООО «Спектр-М»', 'Дата по банку'];
const shared = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  + '<sst count="5">' + strings.map((s) => '<si><t>' + s.replace(/&/g, '&amp;') + '</t></si>').join('') + '</sst>';

const sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  + '<worksheet><sheetData>'
  + '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="E1" t="s"><v>4</v></c></row>'
  + '<row r="2"><c r="A2"><v>123456.78</v></c><c r="B2" t="inlineStr"><is><t>Оплата по счету № УТ-101</t></is></c>'
  + '<c r="C2" t="s"><v>3</v></c><c r="E2" t="s"><v>4</v></c></row>'
  + '</sheetData></worksheet>';

const workbook = '<?xml version="1.0"?><workbook><sheets><sheet name="Лист1" sheetId="1" r:id="rId1"/></sheets></workbook>';
const rels = '<?xml version="1.0"?><Relationships><Relationship Id="rId1" Type="t" Target="worksheets/sheet1.xml"/></Relationships>';
const xlsx = zip([
  { name: '[Content_Types].xml', data: '<?xml version="1.0"?><Types/>' },
  { name: 'xl/workbook.xml', data: workbook },
  { name: 'xl/_rels/workbook.xml.rels', data: rels },
  { name: 'xl/sharedStrings.xml', data: shared },
  { name: 'xl/worksheets/sheet1.xml', data: sheet },
]);

test('firstSheetRows: строки, колонки и типы', () => {
  const rows = firstSheetRows(xlsx);
  assert.equal(rows.length, 2);
  assert.equal(rows[0][0], 'Поступление');
  assert.equal(rows[0][4], 'Дата по банку', 'пропущенная колонка D должна дать дырку');
  assert.equal(rows[1][0], 123456.78, 'число остаётся числом (raw)');
  assert.equal(rows[1][1], 'Оплата по счету № УТ-101');
  assert.equal(rows[1][2], 'ООО «Спектр-М»');
});

test('readWorkbook: имя листа из workbook.xml', () => {
  const sheets = readWorkbook(xlsx);
  assert.equal(sheets.length, 1);
  assert.equal(sheets[0].name, 'Лист1');
});

test('toText: кириллица и кавычки-сущности', () => {
  const text = toText(xlsx, ' ');
  assert.match(text, /ООО «Спектр-М»/);
  assert.match(text, /123456\.78/);
});

test('мусор и пустота дают понятную ошибку, а не падение', () => {
  assert.throws(() => firstSheetRows(Buffer.alloc(0)), /слишком мал/i);
  assert.throws(() => firstSheetRows(Buffer.from('x'.repeat(5000))), /Некорректный XLSX/i);
});

test('колонки и сущности', () => {
  assert.equal(columnIndex('A1'), 0);
  assert.equal(columnIndex('Z9'), 25);
  assert.equal(columnIndex('AA3'), 26);
  assert.equal(decodeEntities('a &amp; b &lt;10&gt; &#1076;'), 'a & b <10> д');
});
