# terminal: shattered — playtest

Плейтест-сборка игры **terminal: shattered**. Открывается сразу в меню игры:

- **НАЧАТЬ СЕССИЮ** — пролог, пробуждение, комната и терминал, финал, короткий опрос.
- **ТЕСТОВЫЙ ПОЛИГОН** — комната и задачи терминала без пролога на любой сложности (Python / C++ / C), ИИ-стенд Элис. Значок показывает, запущено ли всё на ПК с сервером или в браузере без него.
- **ТРЕЙЛЕР**, **СЕКРЕТНЫЕ ДАМПЫ // АРХИВ**, **ОСТАВИТЬ ОТЗЫВ** (также `?feedback=1`).

## Играть

- В браузере: страница GitHub Pages этого репозитория. Вся озвучка лежит в `assets/`, сервер не нужен.
- На своём ПК (полная версия: ИИ-стенд через Ollama, голос для случайных строк, отзывы в `data/feedback.json`):
  `start.bat` (Windows) или `./start.sh` (macOS / Linux), нужен Node.js 18+.

## Отзывы

Опрос сохраняет копию в браузере игрока, а если настроен сборщик — отправляет в Google Таблицу.
Настройка за 5 минут: [`tools/SETUP_FEEDBACK.md`](tools/SETUP_FEEDBACK.md). Смотреть отзывы — `analytics.html` (страница не связана с игрой).

## Публикация (PowerShell, нужен `gh`, вход: `gh auth login`)

Первый раз — репозиторий и GitHub Pages:

```powershell
cd D:\Programs\terminal-shattered-playtest
git init -b main
git add .
git commit -m "Playtest build 1"
gh repo create terminal-shattered-playtest --public --source . --push
gh api -X POST "repos/{owner}/terminal-shattered-playtest/pages" -f build_type=workflow
gh workflow run pages.yml
```

Pages публикует через GitHub Actions (`.github/workflows/pages.yml`): перед выкладкой он проверяет,
что все файлы озвучки из `assets/audio/vo/manifest.json` на месте. Node.js и сервер на Pages не
запускаются — им и не нужно: вся озвучка уже лежит готовыми mp3. Дальше каждый `git push` публикует сам.

Игра появится через 1–2 минуты по адресу `https://<ваш-логин>.github.io/terminal-shattered-playtest/`,
аналитика — `…/analytics.html`.

Релиз с архивом для запуска на ПК:

```powershell
git archive -o ..\terminal-shattered-playtest-v0.1.zip HEAD
gh release create v0.1-playtest ..\terminal-shattered-playtest-v0.1.zip --title "Playtest 1" --notes "Распаковать и запустить start.bat (Windows) или start.sh. Нужен Node.js 18+."
```

Обновление после правок игры:

```powershell
cd D:\Programs\Prezrntation
node tools/build-playtest.js
cd D:\Programs\terminal-shattered-playtest
git add .
git commit -m "Playtest: обновление"
git push
```

## Откуда эта папка

Собирается из основного проекта командой `node tools/build-playtest.js` — правки игры делаются там, здесь только пересборка и коммит. `feedback-config.js` пересборка не трогает: адрес сборщика живёт в этом репозитории.
