# System Patterns

## Архитектура main / preload / renderer
- main.js: создаёт BrowserWindow (sandbox:true, contextIsolation:true, nodeIntegration:false),
  `will-navigate`/`setWindowOpenHandler` запрещены, CSP в index.html.
- preload.js: `contextBridge.exposeInMainWorld('api',{call(n,...a){...}})` + `mailEvents` (событие mail:new).
- renderer.js: единый `store`, `persist()` (debounce), `throttledRender`, очередь `work`/`syncStep`.

## IPC-домены (ipc/*.js)
- Каждый файл: `module.exports = function installX({deps}){ handle(name, fn); ... }`.
- Регистрация в main.js: `require('./ipc/x')({handle,db,...})`.
- `handle` (main.js:10): `(n,f)=>ipcMain.handle(n, async(e,id,...a)=>{...accountContext.run(id,...)})`
  → возвращает `{data}` или `{error}`. Первый аргумент всегда id аккаунта ('sales'|'mail').
- Whitelist в preload.js — единственный барьер доступа renderer к каналам. Новый канал = правка preload.js.

## Мульти-аккаунт
- `AsyncLocalStorage` accountContext; `account()` → 'sales'|'mail'; `secondary()` = mail.
- Профили: userData (sales) и userData-mail-only (mail). Второй ящик = lite-client.

## Данные
- database.js `openDatabase(dir, safeStorage, secondary)` → load()/patch()/setRecord()/getRecord().
- Шифрование через safeStorage. Кэш: cache-v2.json (encrypted), attachment-cache-v1/.
- Хранение реквизитов/полей: {value, sources} (см. saveClientRequisites/requisitesBySource).

## Стиль кода
- .editorconfig: LF, utf-8, indent 2 пробела. Часть файлов — минифицированные однострочные.
- Комментарии-заголовки «// IPC-домен: ...» в начале каждого ipc/*.js.