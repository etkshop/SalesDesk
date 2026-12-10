# Project Brief — SalesDesk

**Что это:** Desktop-приложение (Electron) для отдела продаж: почтовый клиент +
CRM + контроль счетов + разбор оплат + AI-анализ переписки.
**Версия:** 0.9.17 · **productName:** SalesDesk · **main:** main.js

## Стек
- Electron 37.0.0 (devDep), electron-builder 26
- Renderer: чистый JS (без фреймворка), один монолит renderer.js (~129 KB), CSP `script-src 'self'`
- Почта: imapflow (IMAP), nodemailer (SMTP), mailparser
- Документы: pdf-parse, pdfjs-dist, tesseract.js (OCR), mammoth (.docx), word-extractor (.doc), @napi-rs/canvas
- Без `xlsx`-пакета — свой модуль lib/xlsx-lite.js

## Ключевые модули
- main.js — main-процесс, окно, IPC-handle, multi-account
- preload.js — contextBridge, whitelist каналов
- renderer.js — вся UI-логика (store, очередь, счета, CRM)
- index.html / style.css — разметка и стили
- regions.js / crm.js / ui-invoices.js — скрипты renderer (подключаются в index.html)
- database.js — шифрованное хранилище (safeStorage)
- lib/* — доменная логика; ipc/* — IPC-домены
- prices.json — каталог моделей AI

## Возможности
Папки/письма, отправка и ответы, счета по статусам, организации + DaData,
AI-анализ (Provod.ai), оплаты из xlsx/pdf, OCR вложений, CSV-экспорт, шифр-бэкап.