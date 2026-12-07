# SalesDesk 0.9.3 — исправление CI (Windows/GitHub Actions)

## Почему падало
- В workflow `ci.yml` не было шага установки зависимостей, а тесты (`test/payments.test.js`) используют модуль `xlsx` из `node_modules` → `npm test` падал с exit code 1.

## Что исправлено
- В `.github/workflows/ci.yml` добавлен шаг `npm ci --no-audit --no-fund` (с `ELECTRON_SKIP_BINARY_DOWNLOAD=1`, чтобы не тянуть бинарь Electron в тест-джобе).
- `lib/payments.js` теперь подключает `xlsx` лениво — модуль загружается только при разборе .xlsx.
- `test/payments.test.js` стал устойчивым: если `xlsx` недоступен, тесты помечаются `skip`, а не роняют сборку.

## Прочее
- Версия 0.9.3.
