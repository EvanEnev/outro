# Outro

[Русская версия](README.ru.md)

A desktop app for browsing movies, series and anime and watching them in the player you already use. Built with Electron, React and TypeScript.

## Features

- Movies, series and anime from TMDB, with cast, crew, seasons and episodes, in English and Russian
- Anime charts from MyAnimeList and Shikimori, with year and season filters
- "What to watch": five questions, swipe cards and themed collections that end with three options for tonight
- Favorites, watch history, new episodes and resuming where you stopped
- Two-way sync with Shikimori; import from and export to Letterboxd
- Playback of torrents through your own [TorrServer](https://github.com/YouROK/TorrServer) and torrent search through your own Jackett, JacRed or Prowlarr

The app hosts no content and ships with no tracker or indexer addresses. You choose the servers, and you are responsible for having the right to watch what you open.

## Players

| System  | Found automatically                            |
| ------- | ---------------------------------------------- |
| Linux   | mpv, VLC, Haruna, Celluloid, Clapper, SMPlayer |
| Windows | mpv, mpv.net, VLC, MPC-HC, MPC-BE, PotPlayer   |
| macOS   | mpv, IINA, VLC                                 |

Any other player can be selected as a file in the settings.

## Running from source

You need Node.js 22.18 or newer and [pnpm](https://pnpm.io).

```bash
pnpm install
cp .env.example .env
pnpm dev
```

Fill in `.env` before starting:

| Variable                            | Required       | Where to get it                                                                                                                 |
| ----------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_TMDB_TOKEN`                   | yes            | API Read Access Token from the [TMDB settings](https://www.themoviedb.org/settings/api)                                         |
| `MAIN_VITE_SHIKIMORI_CLIENT_ID`     | for signing in | [Shikimori applications](https://shikimori.io/oauth/applications), redirect URI `urn:ietf:wg:oauth:2.0:oob`, scope `user_rates` |
| `MAIN_VITE_SHIKIMORI_CLIENT_SECRET` | for signing in | same page                                                                                                                       |

These values are compiled into the build, so anyone who has your installer can extract them.

## Building

```bash
pnpm build:linux
pnpm build:win
pnpm build:mac
```

Installers are written to `dist`.

To build for every system with GitHub Actions, add the three variables from `.env` as repository secrets (Settings → Secrets and variables → Actions). Then push your commits and start a release with one of these commands. They need the [GitHub CLI](https://cli.github.com); the same choice is on the Actions tab, in the Release workflow.

| Command              | Result                                                      | Example              |
| -------------------- | ----------------------------------------------------------- | -------------------- |
| `pnpm release:test`  | Installers for a check, nothing is published                |                      |
| `pnpm release:beta`  | Pre-release, offered as an update only to other beta builds | 1.0.0 → 1.0.1-beta.0 |
| `pnpm release`       | Release with fixes, or the release of the current beta      | 1.0.0 → 1.0.1        |
| `pnpm release:minor` | Release with new features                                   | 1.0.1 → 1.1.0        |
| `pnpm release:major` | Release with big changes                                    | 1.1.0 → 2.0.0        |

GitHub builds the latest pushed commit of the main branch, counts the version from the last tag, creates the new tag and publishes the release right away. The first release is 1.0.0.

## Checks

```bash
pnpm test
pnpm typecheck
pnpm lint
```

## Known limitations

- The app has been tested on Linux only. Windows and macOS builds are untested.
- The installers are not signed, so Windows and macOS warn about them on first launch. On macOS the app does not update itself.
- The next episode starts automatically only while the page of that series is open.
- On Linux, tracking progress in players other than mpv and VLC needs `busctl` from systemd.
- The proxy setting does not support proxies with a password.
- The Shikimori token is stored in a file only the owner can read, but it is not encrypted.
- When a season is split into parts on Shikimori, the second part is picked up only after its page has been opened.

## Data sources

This product uses the TMDB API but is not endorsed or certified by TMDB. Anime charts come from [Shikimori](https://shikimori.io). Matching anime with TMDB relies on [Fribb/anime-lists](https://github.com/Fribb/anime-lists), licensed under ODbL.

## License

[MIT](LICENSE). The Onest and Manrope fonts are licensed under the [SIL Open Font License](src/renderer/src/assets/fonts).
