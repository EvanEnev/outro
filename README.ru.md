<div align="center">

<img src="build/icon.svg" alt="" width="140">

# Outro

Фильмы, сериалы и аниме<br>в плеере, к которому вы привыкли.

<a href="README.md">English</a> · <b>Русский</b>

[![версия](https://img.shields.io/github/v/release/EvanEnev/outro?include_prereleases&label=%D0%B2%D0%B5%D1%80%D1%81%D0%B8%D1%8F&style=flat-square&labelColor=1c1c1f&color=facc15)](https://github.com/EvanEnev/outro/releases)
[![системы](https://img.shields.io/badge/%D1%81%D0%B8%D1%81%D1%82%D0%B5%D0%BC%D1%8B-Linux%20%7C%20Windows%20%7C%20macOS-facc15?style=flat-square&labelColor=1c1c1f&color=facc15)](https://github.com/EvanEnev/outro/releases)
[![лицензия](https://img.shields.io/github/license/EvanEnev/outro?label=%D0%BB%D0%B8%D1%86%D0%B5%D0%BD%D0%B7%D0%B8%D1%8F&style=flat-square&labelColor=1c1c1f&color=facc15)](LICENSE)

<img src="docs/ru/series.webp" alt="Страница сериала с кнопкой «Продолжить»" width="100%">

</div>

## Что умеет

- **Всё в одном каталоге.** Фильмы, сериалы и аниме из TMDB: актёры, создатели, сезоны и серии, на русском и английском.
- **Ваш плеер.** Приложение само находит установленные плееры, помнит, где вы остановились, включает следующую серию и умеет пропускать заставки в аниме.
- **Что посмотреть.** Пять вопросов и карточки, а в конце три варианта на вечер.
- **Подборки.** Темы от Рождества до киберпанка, серии фильмов и киновселенные, с поиском.
- **Аниме.** Топы MyAnimeList и Shikimori с фильтрами по году и сезону.
- **Своя библиотека.** Избранное, история и новые серии хранятся на вашем компьютере.
- **Синхронизация.** С Shikimori в обе стороны; из Letterboxd можно загрузить архив, а для него сохранить файл. Свои оценки уходят туда же.
- **Зеркала.** Если TMDB не открывается, данные и постеры можно брать с зеркал.
- **Раздачи.** Просмотр через ваш TorrServer и поиск через ваш Jackett, JacRed или Prowlarr.

<table>
<tr><td width="50%"><img src="docs/ru/home.webp" alt="Главная страница" width="100%"><br><p align="center">Продолжение с того же места</p></td><td width="50%"><img src="docs/ru/episodes.webp" alt="Серии" width="100%"><br><p align="center">Серии и прогресс</p></td></tr>
<tr><td width="50%"><img src="docs/ru/anime.webp" alt="Топы аниме" width="100%"><br><p align="center">Топы аниме по сезонам и годам</p></td><td width="50%"><img src="docs/ru/cards.webp" alt="Карточки для выбора, что посмотреть" width="100%"><br><p align="center">Карточки, чтобы выбрать на вечер</p></td></tr>
</table>

> [!NOTE]
> Приложение не хранит никаких видео, адресов трекеров и парсеров в нём нет. Серверы указываете вы, и вы же отвечаете за право смотреть то, что открываете.

## Скачать

Последняя версия лежит на [странице релизов](https://github.com/EvanEnev/outro/releases).

| Система | Файл                                                                                |
| ------- | ----------------------------------------------------------------------------------- |
| Windows | `outro-…-setup.exe`                                                                 |
| macOS   | `outro-…-arm64.dmg` для Apple Silicon, `outro-…-x64.dmg` для Intel                  |
| Linux   | `outro-….AppImage` для любого дистрибутива, `outro_…_amd64.deb` для Debian и Ubuntu |

Это бета, проверена она только на Linux. Установщики не подписаны, поэтому при первом запуске:

- **Windows:** «Подробнее» → «Выполнить в любом случае»
- **macOS:** Системные настройки → Конфиденциальность и безопасность → «Всё равно открыть»

## С чего начать

1. Установите любой плеер из [списка ниже](#плееры), если его ещё нет.
2. Откройте фильм или серию, нажмите кнопку просмотра и выберите свой файл или ссылку.
3. Для раздач укажите в настройках адрес своего [TorrServer](https://github.com/YouROK/TorrServer). Чтобы искать их прямо в приложении, добавьте свой Jackett, JacRed или Prowlarr.

## Плееры

| Система | Находятся сами                                 |
| ------- | ---------------------------------------------- |
| Linux   | mpv, VLC, Haruna, Celluloid, Clapper, SMPlayer |
| Windows | mpv, mpv.net, VLC, MPC-HC, MPC-BE, PotPlayer   |
| macOS   | mpv, IINA, VLC                                 |

Любой другой плеер можно выбрать файлом в настройках.

## Известные ограничения

- На macOS приложение не может обновить себя: кнопка «Обновить» скачает новую версию, а заменить старую нужно самому.
- Отдельные файлы озвучки и субтитров подключаются в mpv, IINA, VLC, MPC и Haruna. В IINA и MPC это не проверено.
- Выбранную в плеере дорожку для следующей серии запоминают только mpv и IINA.
- Время заставок есть не для всех серий: оно из открытой базы [AniSkip](https://aniskip.com), ей отправляются номер аниме, серия и длительность.
- Оценки только отправляются: с Shikimori и Letterboxd они не загружаются. Оценка сезона уходит на Shikimori, если у сезона там своя страница.
- На Linux следить за просмотром в плеерах, кроме mpv и VLC, помогает `busctl` из systemd.
- Владелец зеркала TMDB видит, что вы открываете.
- Ключ входа в Shikimori лежит в файле, который может читать только владелец, но не зашифрован.
- Если сезон на Shikimori разбит на части, вторая подтянется, только когда откроют её страницу.

## Для разработчиков

### Запуск из исходников

Нужны Node.js 22.18 или новее и [pnpm](https://pnpm.io).

```bash
pnpm install
cp .env.example .env
pnpm dev
```

Перед запуском заполните `.env`:

| Переменная                          | Нужна     | Где взять                                                                                                                     |
| ----------------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `VITE_TMDB_TOKEN`                   | всегда    | Read Access Token в [настройках TMDB](https://www.themoviedb.org/settings/api)                                                |
| `MAIN_VITE_SHIKIMORI_CLIENT_ID`     | для входа | [Приложения Shikimori](https://shikimori.io/oauth/applications), redirect URI `urn:ietf:wg:oauth:2.0:oob`, право `user_rates` |
| `MAIN_VITE_SHIKIMORI_CLIENT_SECRET` | для входа | там же                                                                                                                        |

Эти значения попадают в сборку, поэтому их сможет достать любой, у кого есть ваш установщик.

### Сборка

```bash
pnpm build:linux
pnpm build:win
pnpm build:mac
```

Установщики появятся в папке `dist`.

### Проверки

```bash
pnpm test
pnpm typecheck
pnpm lint
```

<details>
<summary><b>Выпуск через GitHub Actions</b></summary>

Чтобы собирать для всех систем в GitHub Actions, добавьте три переменные из `.env` в секреты репозитория (Settings → Secrets and variables → Actions). Затем отправьте коммиты на GitHub и запустите выпуск одной из команд. Для них нужен [GitHub CLI](https://cli.github.com); то же самое можно выбрать на вкладке Actions, в Release.

| Команда              | Что получится                                                 | Пример               |
| -------------------- | ------------------------------------------------------------- | -------------------- |
| `pnpm release:test`  | Установщики для проверки, ничего не публикуется               |                      |
| `pnpm release:beta`  | Бета: обновление до неё предложат только тем, у кого уже бета | 1.0.0 → 1.0.1-beta.0 |
| `pnpm release`       | Релиз с исправлениями или выпуск текущей беты                 | 1.0.0 → 1.0.1        |
| `pnpm release:minor` | Релиз с новыми возможностями                                  | 1.0.1 → 1.1.0        |
| `pnpm release:major` | Релиз с большими изменениями                                  | 1.1.0 → 2.0.0        |

GitHub собирает последний отправленный коммит главной ветки, считает версию от последней метки, сам создаёт новую и сразу публикует релиз. Первый релиз получит версию 1.0.0.

</details>

## Источники данных

Приложение использует API TMDB, но не одобрено и не сертифицировано TMDB. Топы аниме приходят с [Shikimori](https://shikimori.io). Сопоставлять аниме с TMDB помогает таблица [Fribb/anime-lists](https://github.com/Fribb/anime-lists), лицензия ODbL.

## Лицензия

[MIT](LICENSE). Шрифты Onest и Manrope распространяются по [SIL Open Font License](src/renderer/src/assets/fonts).
