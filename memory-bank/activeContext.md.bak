# Active Context

## Фокус
Восстановление после случайной порчи renderer.js (восстановлен из git) + аудит-задачи.

## Реализовано (в рабочем дереве, не закоммичено)
- 3 фикса адреса: `i.to[0]` → `i.to.split(/[,;\n]/).find(x=>x.trim())` (renderer.js ~163/206/261).
- `updateLiteButton()` + `liteAvailable=await call('liteAvailable')` в конце run() (renderer.js ~558 и ~551).
- Удалён мёртвый канал `prefetch` (ipc/mail-read.js).
- Удалён мёртвый канал `processInvoiceWithCustomization` (ipc/invoices.js) + тест ipc-modules.test.js.
- Новый `ipc/restore.js` (restoreBackup) + подключение в main.js.
- Новый `lib/xlsx-lite.js`; переключены lib/payments.js и lib/requisites.js; `xlsx` удалён из package.json.
- Новые тесты: test/inv.test.js, test/xlsx-lite.test.js, test/fixtures/xlsx-fixture.js.
- index.html: добавлена кнопка `#litemail` в панель railMore.

## СЛОМАНО / требует проверки (приоритет)
1. [P0] renderer.js:554 `invLastNum`: `...Number(m[m.length-1])/string:""` — `/string` баг.
   Правильно: `m?String(Number(m[m.length-1])):""` (убрать ведущие нули, вернуть строку).
2. [P0] Дубль `restoreBackup`: ipc/crm.js (стр. 4–10) И ipc/restore.js → 2× ipcMain.handle → краш.
   Решить: оставить в crm.js и удалить ipc/restore.js, ЛИБО убрать из crm.js и оставить модуль; поправить main.js.
3. [P0] main.js подключает ipc/restore дважды (строка 41 и строка 45).
4. [P0] preload.js whitelist: убрать `prefetch`, `processInvoiceWithCustomization`; добавить `restoreBackup`.
5. [P1] test/inv.test.js: ESM + локальная копия invLastNum — не тестирует реальный renderer.

## Не начато
- Task 8: группировка счетов (День/Неделя/Месяц/Клиент) в openInvoices/renderer.js —
  переписать `draw()` и `g.onchange` (сейчас `invoiceGroup` не используется при отрисовке).

## Проверки
- `npm test` → 62 pass / 0 fail. `npm run check` → OK (55 файлов).
- Полная проверка запуска приложения после фиксов P0 обязательна.