<div align="center">

<img src="build/icon.svg" alt="" width="140">

# Outro

Browse movies, series and anime,<br>and watch them in the player you already use.

<b>English</b> · <a href="README.ru.md">Русский</a>

[![release](https://img.shields.io/github/v/release/EvanEnev/outro?include_prereleases&label=release&style=flat-square&labelColor=1c1c1f&color=facc15)](https://github.com/EvanEnev/outro/releases)
[![platform](https://img.shields.io/badge/platform-Linux%20%7C%20Windows%20%7C%20macOS-facc15?style=flat-square&labelColor=1c1c1f&color=facc15)](https://github.com/EvanEnev/outro/releases)
[![license](https://img.shields.io/github/license/EvanEnev/outro?label=license&style=flat-square&labelColor=1c1c1f&color=facc15)](LICENSE)

<img src="docs/en/home.webp" alt="Home page: continue a series, a movie or anime" width="100%">

</div>

## Features

- **One catalog.** Movies, series and anime from TMDB with cast, crew, seasons and episodes, in English and Russian.
- **Your player.** The app finds the players you have, remembers where you stopped, starts the next episode and can skip anime intros.
- **What to watch.** Five questions and swipe cards that end with three options for tonight.
- **Collections.** Themes from Christmas to cyberpunk, series by Netflix, HBO and other services, film series and cinematic universes, with search.
- **Anime.** Charts from MyAnimeList and Shikimori with year and season filters, torrent search on Nyaa.
- **Your library.** Favorites, watch history and new episodes of the series you follow, stored on your computer.
- **Sync.** Two-way with Shikimori and MyShows, import from and export to Letterboxd, your ratings and watchlist from Kinopoisk. Watched titles, ratings and lists are switched on separately.
- **Ratings.** Kinopoisk and IMDb next to the TMDB score.
- **Mirrors.** If TMDB does not open, its data and posters can come from mirrors.
- **Torrents.** Playback through your own TorrServer and search through your own Jackett, JacRed or Prowlarr. Any file, or the whole torrent, can be saved to your computer, and the app can save the next episodes by itself.
- **Offline.** Downloaded titles are collected in the library and play from the disk without the internet, with details, episodes and progress. When the internet is gone, everything else is hidden until it is back; a switch in the settings does the same by hand.
- **Dubs over torrents.** Russian sound from Kodik is fitted to the video of the torrent: shifts, cuts and insertions are taken into account.

<table>
<tr><td width="50%"><img src="docs/en/movie.webp" alt="Movie page" width="100%"><br><p align="center">Movies from where you stopped</p></td><td width="50%"><img src="docs/en/episodes.webp" alt="Episodes of a series" width="100%"><br><p align="center">Episodes and progress</p></td></tr>
<tr><td width="50%"><img src="docs/en/movies.webp" alt="Movie catalog" width="100%"><br><p align="center">Movies by genre, rating and year</p></td><td width="50%"><img src="docs/en/service.webp" alt="Series by HBO" width="100%"><br><p align="center">Series by HBO, Netflix and other services</p></td></tr>
<tr><td width="50%"><img src="docs/en/anime.webp" alt="Anime charts" width="100%"><br><p align="center">Anime charts by season and year</p></td><td width="50%"><img src="docs/en/cards.webp" alt="Cards for choosing what to watch" width="100%"><br><p align="center">Cards for choosing something tonight</p></td></tr>
</table>

> [!NOTE]
> The app hosts no content. For anime it searches Nyaa for torrents and Kodik for dubs (YummyAnime provides the list); you choose all other servers. You are responsible for having the right to watch what you open.

## Download

Get the latest version on the [releases page](https://github.com/EvanEnev/outro/releases).

| System  | File                                                                            |
| ------- | ------------------------------------------------------------------------------- |
| Windows | `outro-…-setup.exe`                                                             |
| macOS   | `outro-…-arm64.dmg` for Apple Silicon, `outro-…-x64.dmg` for Intel              |
| Linux   | `outro-….AppImage` for any distribution, `outro_…_amd64.deb` for Debian, Ubuntu |

The app is in beta and has been tested on Linux and Windows. The installers are not signed, so on first launch:

- **Windows:** More info → Run anyway
- **macOS:** System Settings → Privacy & Security → Open Anyway

## Getting started

1. Install any player from the [list below](#players), if you do not have one yet.
2. Open a movie or an episode, press the play button and choose your own file or link.
3. For torrents, set the address of your [TorrServer](https://github.com/YouROK/TorrServer) in the settings. To search for them from the app, add your Jackett, JacRed or Prowlarr.

## Players

| System  | Found automatically                            |
| ------- | ---------------------------------------------- |
| Linux   | mpv, VLC, Haruna, Celluloid, Clapper, SMPlayer |
| Windows | mpv, mpv.net, VLC, MPC-HC, MPC-BE, PotPlayer   |
| macOS   | mpv, IINA, VLC                                 |

Any other player can be selected as a file in the settings.

## Known limitations

- Dubs over torrents need [ffmpeg](https://ffmpeg.org/download.html), which the app does not include. Where the video is longer than the dub, there is silence.
- If you close the app, saving goes on from the same place after the next start. A file with a separate dub or subtitles starts over.
- On macOS the app cannot install updates itself: the Update button downloads the new version, and you replace the old one.
- Only mpv and IINA remember the track you picked in the player for the next episode.
- Intro timings are not available for every episode. They come from the open [AniSkip](https://aniskip.com) database, which receives the anime number, the episode and its length.
- Ratings are only sent to Shikimori and MyShows, and only loaded from Kinopoisk: it has no way to send them. MyShows gets series only, no movies. A season rating is sent to Shikimori if the season has its own page there.
- On Linux, tracking progress in players other than mpv and VLC needs `busctl` from systemd.
- Kinopoisk ratings come through the unofficial [kinopoiskapiunofficial.tech](https://kinopoiskapiunofficial.tech) with your own key. The service refreshes them every 30 days and only sees public profiles.
- A MyShows season is skipped if the site has more episodes in it than TMDB.
- The owner of a TMDB mirror can see what you open.
- The Shikimori and MyShows tokens are stored in files only the owner can read, but they are not encrypted.
- When a season is split into parts on Shikimori, the second part is picked up only after its page has been opened.

## Development

### Running from source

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

### Building

```bash
pnpm build:linux
pnpm build:win
pnpm build:mac
```

Installers are written to `dist`.

### Checks

```bash
pnpm test
pnpm typecheck
pnpm lint
```

<details>
<summary><b>Releasing with GitHub Actions</b></summary>

To build for every system with GitHub Actions, add the three variables from `.env` as repository secrets (Settings → Secrets and variables → Actions). Then push your commits and start a release with one of these commands. They need the [GitHub CLI](https://cli.github.com); the same choice is on the Actions tab, in the Release workflow.

| Command              | Result                                                      | Example              |
| -------------------- | ----------------------------------------------------------- | -------------------- |
| `pnpm release:test`  | Installers for a check, nothing is published                |                      |
| `pnpm release:beta`  | Pre-release, offered as an update only to other beta builds | 1.0.0 → 1.0.1-beta.0 |
| `pnpm release`       | Release with fixes, or the release of the current beta      | 1.0.0 → 1.0.1        |
| `pnpm release:minor` | Release with new features                                   | 1.0.1 → 1.1.0        |
| `pnpm release:major` | Release with big changes                                    | 1.1.0 → 2.0.0        |

GitHub builds the latest pushed commit of the main branch, counts the version from the last tag, creates the new tag and publishes the release right away. The first release is 1.0.0.

</details>

## Data sources

This product uses the TMDB API but is not endorsed or certified by TMDB. Anime charts come from [Shikimori](https://shikimori.io). Matching anime with TMDB relies on [Fribb/anime-lists](https://github.com/Fribb/anime-lists), licensed under ODbL.

## License

[MIT](LICENSE). The Onest and Manrope fonts are licensed under the [SIL Open Font License](src/renderer/src/assets/fonts).
