# Tech Context

## Команды
- `npm start` → electron .
- `npm run check` → scripts/check.mjs (node --check по всем *.js + проверка require-путей)
- `npm test` → node --test (тесты в test/)
- `npm run test-invoice` → test-invoice-customization.js
- `npm run build:win` → electron-builder --win nsis --x64 (dist/)

## CI
- .github/workflows/ci.yml: ubuntu, node 22, `npm ci` (ELECTRON_SKIP_BINARY_DOWNLOAD=1) → check → test.
- .github/workflows/windows.yml: windows-latest, сборка installer (nsis x64), artifact 14 дней.

## Зависимости
- prod: @napi-rs/canvas, html-to-text, imapflow, mailparser, mammoth, nodemailer,
  pdf-parse, pdfjs-dist, tesseract.js, word-extractor.
- dev: electron 37, electron-builder 26.
- asarUnpack (electron-builder): tesseract.js, tesseract.js-core, pdfjs-dist, @napi-rs/canvas.

## Известные ограничения / подводные камни
- **Poppler/pdftotext** — внешний системный бинарь для разбора PDF (lib/invoice-scan.js, lib/payments.js).
  mac: `brew install poppler`; win: pdftotext.exe в PATH. Ищется в /opt/homebrew/bin, /usr/local/bin, /usr/bin.
- **pdftoppm** — рендер PDF→PNG для OCR (lib/pdf-render.js), иначе pdfjs+canvas.
- **xlsx-пакет удалён** → lib/xlsx-lite.js (свой ZIP+XML ридер, лимиты против zip-bomb).
  Бинарный OLE2 `.xls` НЕ поддерживается — внятная ошибка (isOle2).
- `node --test` + ESM-тесты (inv.test.js использует import) → warning
  [MODULE_TYPELESS_PACKAGE_JSON]. package.json без "type":"module".
- CSP index.html: `default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'`.