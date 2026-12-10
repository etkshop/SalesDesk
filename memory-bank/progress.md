# Progress

## Изменённые файлы (git status, ветка main, HEAD c4d9899)
modified: index.html, ipc/crm.js, ipc/invoices.js, ipc/mail-ops.js, ipc/mail-read.js,
lib/payments.js, lib/requisites.js, main.js, package.json, package-lock.json,
renderer.js, test/ipc-modules.test.js, test/payments.test.js, test/requisites.test.js
new: ipc/restore.js, lib/xlsx-lite.js, test/inv.test.js, test/xlsx-lite.test.js, test/fixtures/xlsx-fixture.js

## Применённые правки (из истории)
- renderer.js восстановлен из git; заново применены fix адресов, updateLiteButton, вызов liteAvailable.
- ipc/invoices.js: удалён processInvoiceWithCustomization (тест обновлён).
- ipc/mail-read.js: удалён prefetch.
- lib/payments.js: parseXlsx переведён на xlsx-lite.firstSheetRows; .xls (OLE2) → ошибка.
- lib/requisites.js: textFrom для xls/xlsx на xlsx-lite.toText; isOle2 → пусто.
- package.json: удалена зависимость xlsx (и из package-lock).
- ipc/mail-ops.js: добавлен параметр db в installMailOps.
- Добавлен ipc/restore.js + require в main.js.
- index.html: кнопка #litemail.

## Тесты
- node --test: tests 62, pass 62, fail 0 (включая xlsx-lite, payments, requisites, inv).
- npm run check: OK, 55 файлов.

## Осталось
- Починить P0 (invLastNum, дубль restoreBackup, main.js×2, preload whitelist).
- Task 8: группировка счетов.
- Прогнать npm test + npm run check после фиксов; ручная проверка запуска.
- Подготовка релиза (CHANGES-<version>.md, bump версии).