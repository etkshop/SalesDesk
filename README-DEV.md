# SalesDesk — заметки для разработчика

## Запуск и проверки
- `npm install` — зависимости.
- `npm start` — запуск приложения (Electron).
- `npm run check` — синтаксическая проверка всех JS-файлов (`scripts/check.mjs`).
- `npm test` — юнит-тесты (`node --test`, папка `test/`).
- `npm run build:win` — сборка NSIS под Windows.
- Отладка рендерера: `ELECTRON_ENABLE_LOGGING=1 npm start` (лог консоли окна в терминал).

## Структура
```
main.js                — бутстрап main-процесса: настройки, окно, установка IPC-доменов
preload.js             — bridge renderer→main (whitelist каналов)
index.html             — разметка (шапка, сайдбар, список, читатель, настройки, compose)
renderer.js            — клиентская логика (список, чтение, история, счета, клиенты)
ui-invoices.js         — UI правил счетов + ИИ-классификация (глобальные функции)
style.css              — стили

lib/                   — независимые модули (внедрение зависимостей):
  util.js                escapeMail, attachmentName
  limiter.js             ограничитель параллелизма (пул IMAP)
  mail-client.js         IMAP-ядро (connectRun/imap) c таймаутами
  attachments.js         кэш вложений
  invoice-scan.js        разбор PDF-счетов (pdftotext)
  ai-ledger.js           журнал расходов AI

ipc/                   — IPC-домены (install({ deps })):
  cache.js               cacheGet/cachedBody/cachePut
  settings.js            settings/save
  mail-read.js           folders/messages/parseMessage/read/prefetch/extractRequisites
  mail-ops.js            attachment/scanInvoices/pick/switchAccount/send/archiveSent
  mail-actions.js        move/flag/otherFolders/transfer
  search.js              searchMail
  invoices.js            invoiceCustomization*/processInvoiceWithCustomization/invoiceExportCsv
  ai.js                  aiKey/catalog/usage/analyze/aiClassifyContact
  crm.js                 backup/dadata
  misc.js                inspect

invoice.js  crm.js  regions.js  search.js  marked.js  prices.json  — данные/утилиты
test/       — тесты (node:test)
```

## Конвенции
- Не менять поведение без необходимости; изменения — маленькими шагами, с тестами.
- IPC-каналы добавлять в whitelist `preload.js`.
- В модулях `lib/`/`ipc/` зависимости передаются аргументами (никакого доступа к `app`/окну из `lib/`).
- Учитывать CSP: без inline-обработчиков в HTML, только `addEventListener`/`.onclick`.
