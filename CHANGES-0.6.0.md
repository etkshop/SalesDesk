# 0.6.0 — в разработке

## 0.6.0-alfa.14
- ИИ-классификация клиента вынесена в отдельную низкоприоритетную очередь — не блокирует разбор почты.

## 0.6.0-alfa.13
- Экспорт реестра счетов в CSV (BOM для Excel), кнопка «Экспорт CSV» в разделе «Счета».
- Добавлен README-DEV.md (структура, скрипты, тесты).

## 0.6.0-alfa.12
- Сайдбар показывает суммарное число непрочитанных по аккаунту.
- Подсказка на письме, если клиент не определён (как запустить ИИ-определение).

## 0.6.0-alfa.11
- Завершён вынос IPC-доменов: `ipc/cache`, `ipc/settings`, `ipc/crm` (backup/dadata), `ipc/misc` (inspect).
- `main.js` стал бутстрапом: 38 строк, 0 обработчиков, 10 install-вызовов. Smoke-тесты IPC — 41 тест.

## 0.6.0-alfa.10
- Остальные почтовые операции вынесены в `ipc/mail-ops.js` (`attachment`, `scanInvoices`, `pick`, `switchAccount`, `send`, `archiveSent`); `win` внедряется как `getWin()`.

## 0.6.0-alfa.9
- Почтовое чтение вынесено в `ipc/mail-read.js` (`folders`, `messages`, `parseMessage`, `read`, `prefetch`, `extractRequisites`).

## 0.6.0-alfa.8
- Серверный поиск вынесен в `ipc/search.js` (`searchMail`).
- Почтовые действия вынесены в `ipc/mail-actions.js` (`move`, `flag`, `otherFolders`, `transfer`).
- Smoke-тесты IPC-модулей (ipc-modules) — 35 тестов всего.

## 0.6.0-alfa.7
- AI-домен вынесен в `ipc/ai.js` (`aiKey`, `catalog`, `usage`, `analyze`, `aiClassifyContact` вместе с `aiBusy`/`catalogPrices`/`apiKey`/`aiJson`); `main.js` только подключает домен с зависимостями.

## 0.6.0-alfa.6
- Журнал расходов AI вынесен в `lib/ai-ledger.js` (внедрение profileDir/safeStorage/fs); `main.js` использует модуль.
- Тесты: ai-ledger (31 тест всего).

## 0.6.0-alfa.5
- Начат вынос IPC-доменов: правила счетов перенесены в `ipc/invoices.js` (install-функция); `main.js` их подключает.
- Упаковка `ipc/**/*.js`.

## 0.6.0-alfa.4
- IMAP-ядро вынесено в `lib/mail-client.js` (внедрение ImapFlow/getSettings/accountKey); `main.js` создаёт клиент и использует `imap`.
- Тесты: mail-client (29 тестов всего).

## 0.6.0-alfa.3
- Вынесен слой вложений в `lib/attachments.js` (фабрика с внедрением путей); `main.js` подключает модуль и вызывает через `attachments.*`.
- Тесты: attachments (26 тестов всего).

## 0.6.0-alfa.2
- Вынесены `lib/util.js` (escapeMail, attachmentName) и `lib/invoice-scan.js` (разбор PDF-счетов); `main.js` подключает их.
- Тесты расширены: util, invoice-scan (25 тестов всего).

## 0.6.0-alfa.1
- Модуляризация: UI счетов и ИИ-классификация вынесены в `ui-invoices.js`.
- Новый модуль `lib/limiter.js` — ограничитель параллелизма (пул IMAP) с юнит-тестами.
- Набор тестов расширен (`node:test`): invoice, search, crm, regions, database, limiter (21 тест).
- `npm run check` (синтаксическая проверка всех файлов) и CI (GitHub Actions) для проверок и тестов.
- `tsconfig.json` (checkJs off, для редактора) и `.editorconfig`.
- Ручное «Определить клиента (ИИ)» в меню письма (рядом с Eco/Pro).

## Планируется далее
- Полная модуляризация `main.js` (IPC-домены) и `renderer.js` (store/ui/features).
- IDLE и инкрементальная синхронизация, тоталы непрочитанного по аккаунту.
- CRM: треды по References, низкоприоритетная очередь ИИ.
- Счета: реестр, статусы, напоминания, экспорт CSV/XLSX.
- UX: командная палитра, быстрые фильтры; автообновление и подпись сборок.
