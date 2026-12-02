# SalesDesk 0.4.4 — Windows x64

1. Создайте пустой приватный репозиторий на https://github.com/new (без README).
2. Распакуйте ZIP. Откройте терминал в папке SalesDesk, где находится package.json. Установите Git for Windows, если его нет.
3. Выполните команды, заменив USER на логин GitHub:

```
git init -b main
git add .
git commit -m "SalesDesk 0.4.4"
git remote add origin https://github.com/USER/SalesDesk.git
git push -u origin main
```

Если Git требует имя и email, задайте `git config user.name "Your Name"` и `git config user.email "YOUR_EMAIL"` и повторите commit. Войдите в GitHub через окно Git Credential Manager. Если Actions не запустился автоматически, откройте Actions → Build SalesDesk Windows → Run workflow → main → Run workflow. При необходимости включите Actions в настройках репозитория.

4. Дождитесь зеленой отметки. Откройте запуск, внизу Artifacts скачайте SalesDesk-Windows-x64. Распакуйте этот ZIP и запустите SalesDesk-0.4.4-Windows-x64-Setup.exe. Установщик не подписан. Если политика компании запрещает запуск, обратитесь к IT.
5. Введите настройки почты и AI заново. Локальная база Mac зашифрована ключами ОС и не переносится простым копированием. Не загружайте пароли, базу, письма и ключи в GitHub.
6. Для PDF установите Poppler for Windows отдельно (например `winget search poppler`, затем установите подходящий пакет из доверенного источника). Добавьте папку с pdftotext.exe в PATH пользователя, перезапустите приложение, проверьте в новом PowerShell `pdftotext -v`. Без этого почта работает, но извлечение данных счетов из PDF недоступно.

Сборка проверяет синтаксис и наличие SQLite в Electron. Реальный запуск на Windows и работу с почтой необходимо проверить после установки. Не используйте рабочие письма для первого теста отправки.
