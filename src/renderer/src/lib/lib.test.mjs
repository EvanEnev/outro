import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  absoluteNumber,
  allWatched,
  continueWatching,
  downloadedTitles,
  formatTime,
  fromTmdb,
  fullYears,
  isMain,
  isWatched,
  lastAired,
  lastEntry,
  mergeHistory,
  nextEpisode,
  letterboxdCsv,
  seasonStarts,
  toSeasons,
  watchDates,
  wantedEpisode,
  watchedTitles,
  withProgress,
  withWatched
} from './watch.ts'
import { letterboxdFilms, letterboxdUser, sameTitle, unzip } from './letterboxd.ts'
import { hasRole, isForeign, personRoles, pickCrew, readableNames } from './crew.ts'
import {
  animeByDate,
  animeParts,
  cardTitles,
  linkEpisodes,
  merge,
  ownAnime,
  partWith,
  period,
  progress,
  scoreToSend,
  seasonOf
} from './shikimori.ts'
import { filtersFor, fits, insertAfter, optionsOf, rightLength } from './pick.ts'
import { franchiseTitle, universeOf } from './collections.ts'
import { ARROWS, nearest } from './spatial.ts'
import { ageRating } from './age.ts'
import { configFor } from '../../../shared/config.ts'
import { align, RATE, soundOf } from '../../../main/services/align.ts'
import { parseBiography } from './biography.ts'
import { mirrorUrl } from '../../../shared/tmdb.ts'
import { kinopoiskIds, parseScores } from './kinopoisk.ts'
import { migrations } from '../../../main/services/config-migrations.ts'
import { matchEpisodes, mergeWatched, toFive } from './myshows.ts'
import {
  chosenTracks,
  isTorrentLink,
  episodesIn,
  matchEpisode,
  mixOf,
  plainStreamUrl,
  searchTitles,
  serverAddress,
  torrentOf,
  withTracks,
  sameMix
} from './torrents.ts'
import { bestStream, dubsOf, linksPath, parsePlayer } from './kodik.ts'
import {
  bytesOf,
  filterReleases,
  filterValues,
  parseReleases,
  parseTitle,
  fitOf,
  sortReleases,
  withPrefer
} from './releases.ts'

const film = (id) => ({ id, type: 'movie', title: `m${id}`, poster: null })
const show = { id: 1, type: 'tv', title: 't1', poster: null }
const entry = (item, position, updatedAt, episode) => ({
  item,
  episode,
  position,
  updatedAt,
  duration: 100,
  source: '/x.mkv'
})
const seasons = [
  { number: 0, episodes: 5, aired: 5, first: 1 },
  { number: 1, episodes: 2, aired: 2, first: 1 },
  { number: 2, episodes: 1, aired: 1, first: 1 }
]
const at = (season, episode, position) => entry(show, position, 1, { season, episode })

test('serverAddress: протокол можно не писать, лишнее отбрасывается, не адрес — undefined', () => {
  assert.equal(serverAddress('example.com:5665'), 'https://example.com:5665')
  assert.equal(serverAddress('192.168.1.5:8090/'), 'https://192.168.1.5:8090')
  assert.equal(serverAddress('[::1]:8090'), 'https://[::1]:8090')
  assert.equal(serverAddress('HTTP://nas:8090/#/home'), 'http://nas:8090')
  for (const bad of ['', 'http://', 'ftp://nas', 'http://nas:99999', 'две части']) {
    assert.equal(serverAddress(bad), undefined, bad)
  }
})

test('nextEpisode', () => {
  assert.deepEqual(nextEpisode(seasons), { season: 1, episode: 1 })
  assert.deepEqual(nextEpisode(seasons, at(1, 1, 50)), { season: 1, episode: 1 })
  assert.deepEqual(nextEpisode(seasons, at(1, 1, 95)), { season: 1, episode: 2 })
  assert.deepEqual(nextEpisode(seasons, at(1, 2, 95)), { season: 2, episode: 1 })
  assert.deepEqual(nextEpisode(seasons, at(2, 1, 95)), { season: 2, episode: 1 })
  assert.equal(nextEpisode([]), undefined)
})

test('continueWatching: досмотренный фильм уходит, сериал остаётся, без повторов', () => {
  const history = {
    a: entry(film(1), 95, 5),
    b: entry(film(2), 10, 1),
    c: entry(show, 95, 3, { season: 1, episode: 1 }),
    d: entry(show, 20, 2, { season: 1, episode: 2 })
  }
  assert.deepEqual(
    continueWatching(history).map((i) => i.title),
    ['t1', 'm2']
  )
  const all = [1, 2].map((e) => ({ ...entry(show, 95, 9, { season: 1, episode: e }), done: true }))
  assert.deepEqual(continueWatching({ ...all }), [])
  assert.equal(lastEntry({ ...all }, show), all[1])
  assert.equal(lastEntry(history, show), history.c)
  assert.equal(lastEntry(history, film(1)), history.a)
})

test('withProgress: даты досмотров копятся и переживают повторный просмотр', () => {
  const day = 24 * 60 * 60 * 1000
  const at = (e, position, now) => withProgress(e, position, 100, now)
  let e = at(entry(film(1), 0, 0), 50, day)
  assert.equal(watchDates(e), undefined)
  e = at(at(e, 95, 2 * day), 99, 2 * day + 60)
  assert.deepEqual(watchDates(e), [2 * day])
  e = at(at(e, 10, 2 * day + 90), 95, 2 * day + 99)
  assert.deepEqual(watchDates(e), [2 * day + 99])
  e = at(e, 5, 9 * day)
  assert.deepEqual(watchDates(e), [2 * day + 99])
  assert.deepEqual(watchDates(at(e, 95, 9 * day)), [2 * day + 99, 9 * day])

  assert.deepEqual(watchDates(entry(film(1), 95, 7)), [7])
  assert.deepEqual(watchDates({ ...entry(film(1), 1, 7), duration: 1 }), [])
})

test('watchedTitles: свежие первыми, серии сложены, чужое только без своих отметок', () => {
  const history = {
    a: entry(film(1), 95, 5),
    b: entry(film(2), 10, 9),
    c: entry(show, 95, 3, { season: 1, episode: 1 }),
    d: entry(show, 95, 7, { season: 1, episode: 2 }),
    e: { ...entry(film(3), 0, 50), watched: [1] },
    f: { ...entry({ ...film(7), title: 'Б', subtitle: '2001' }, 1, 0), duration: 1 },
    g: { ...entry({ ...film(8), title: 'А', subtitle: '2001' }, 1, 0), duration: 1 },
    h: { ...entry({ ...film(9), title: 'В', subtitle: '2020' }, 1, 0), duration: 1 }
  }
  const other = { ...show, id: 4 }
  const titles = watchedTitles(history, [
    { item: show, episodes: 12, at: 99 },
    { item: other, episodes: 12, at: 6 },
    { item: other, episodes: 13, at: 4 }
  ])
  assert.deepEqual(
    titles.map(({ item, episodes, at }) => [item.id, episodes, at]),
    [
      [show.id, 2, 7],
      [4, 25, 6],
      [1, 0, 5],
      [3, 0, 1],
      [9, 0, 0],
      [8, 0, 0],
      [7, 0, 0]
    ]
  )
})

test('letterboxdCsv: дни местные, повторы помечены, без даты — пустые поля', () => {
  const [night, morning] = [new Date(2026, 4, 1, 23, 30), new Date(2026, 5, 2, 0, 30)].map(Number)
  const history = {
    'movie-1': { ...entry(film(1), 95, morning), watched: [night, morning] },
    'movie-2': { ...entry(film(2), 1, 7), duration: 1 }
  }
  assert.deepEqual(
    letterboxdCsv([film(1), film(2), film(3)], history, { 'movie-1': 8, 'movie-3': 5 }).split('\n'),
    [
      'tmdbID,WatchedDate,Rewatch,Rating10',
      '1,2026-05-01,false,8',
      '1,2026-06-02,true,8',
      '2,,,',
      '3,,,5'
    ]
  )
})

test('архив Letterboxd: даты из дневника, список «посмотреть», удалённое не берём', async () => {
  const zip =
    'UEsDBBQACAAIACi9mF0AAAAAAAAAAAAAAAARAAAAZGVsZXRlZC9kaWFyeS5jc3ZzSSxJ1fFLzE3ViUxNLNLxSS0pSS1Kyq9IUQgN8tQJSizJzEvXCUotTyxJztAJSUwv1gkHMVNTFFyAOrmMDIwMdA0MgUjHJTUntSQ1RcfIwMBAp1QHCBCSXABQSwcI+bfpcloAAABnAAAAUEsDBBQACAAIACi9mF0AAAAAAAAAAAAAAAAJAAAAZGlhcnkuY3N2fc6xCsIwFIXhXfAdwp1PJQltwVUKIohDUMTx1lzaDhpor+jjmzp0dPuH88FpWAUnfghuwiOOoipjmz7RXMIBgXV4dgjyZr33OHM34TqnRNNkuV5568vCVoX1oH1KEUZ7MUQ7jkQEt61rvBzKTQUQw7SEhbgfn+M/98jnJmAZZ/gFUEsHCLjuwTKBAAAAuAAAAFBLAwQUAAgAAAAovZhdAAAAAAAAAAAAAAAACwAAAHdhdGNoZWQuY3N277u/RGF0ZSxOYW1lLFllYXIsTGV0dGVyYm94ZCBVUkkKMjAyMy0wMS0wMSwiR29vZCwgdGhlICIiQmFkIiIiLDE5NjYsZjEKMjAyMy0wMi0wMSxEcml2ZSwyMDExLGYyUEsHCK5vnPJgAAAAYAAAAFBLAwQUAAgACAAovZhdAAAAAAAAAAAAAAAADQAAAHdhdGNobGlzdC5jc3ZzSSxJ1fFLzE3ViUxNLNLxSS0pSS1Kyq9IUQgN8uQyMjAy0TUwBCIdl9K8VB1DSwsTnTRjqLgRXBzIN9RJM4GKG4PFizLLQBKGQAkjLgBQSwcIZIbY5U4AAABnAAAAUEsBAhQDFAAIAAgAKL2YXfm36XJaAAAAZwAAABEAAAAAAAAAAAAAAIABAAAAAGRlbGV0ZWQvZGlhcnkuY3N2UEsBAhQDFAAIAAgAKL2YXbjuwTKBAAAAuAAAAAkAAAAAAAAAAAAAAIABmQAAAGRpYXJ5LmNzdlBLAQIUAxQACAAAACi9mF2ub5zyYAAAAGAAAAALAAAAAAAAAAAAAACAAVEBAAB3YXRjaGVkLmNzdlBLAQIUAxQACAAIACi9mF1khtjlTgAAAGcAAAANAAAAAAAAAAAAAACAAeoBAAB3YXRjaGxpc3QuY3N2UEsFBgAAAAAEAAQA6gAAAHMCAAAKAExldHRlcmJveGQ='
  const files = await unzip(new Blob([Buffer.from(zip, 'base64')]))
  const day = (film) => new Date(film.at).toLocaleDateString('en-GB')
  const films = letterboxdFilms(files)
  assert.deepEqual(
    films.map((f) => [f.name, f.year, f.watched?.length, day(f)]),
    [
      ['Good, the "Bad"', 1966, 2, '01/01/2025'],
      ['Drive', 2011, 0, '01/02/2023'],
      ['Dune', 2021, undefined, '01/02/2024'],
      ['Dune', 1984, undefined, '01/01/2024']
    ]
  )
  await assert.rejects(unzip(new Blob(['не архив, просто достаточно длинный текст'])))
  assert.throws(() => letterboxdFilms({ watchlist: 'Date,Name' }))
  assert.equal(letterboxdUser({ profile: 'Date Joined,Username\n2020-01-01,me\n' }), 'me')
  assert.equal(letterboxdUser(files), undefined)
})

test('sameTitle', () => {
  assert.ok(sameTitle('WALL·E', 'Wall-E') && sameTitle('Amélie', 'Amelie'))
  assert.ok(!sameTitle('Chernobyl', 'Mother of Chernobyl') && !sameTitle('七人の侍', '生きる'))
})

test('withWatched: дни не удваиваются, место остановки остаётся', () => {
  const [may, june] = [new Date(2026, 4, 1, 23, 30), new Date(2026, 5, 2, 12)].map(Number)
  const noon = new Date(2026, 4, 1, 12).getTime()
  const fresh = withWatched(film(1), undefined, [june, noon], june)
  assert.deepEqual([fresh.watched, isWatched(fresh), fresh.updatedAt], [[noon, june], true, june])
  const own = { ...entry(film(1), 40, 9), watched: [may] }
  assert.deepEqual(withWatched(film(1), own, [noon, june], june), { ...own, watched: [may, june] })
  const cleared = { ...entry(film(1), 0, 9), duration: 0 }
  assert.deepEqual(withWatched(film(1), cleared, [], june).duration, 1)
})

test('formatTime', () => {
  assert.equal(formatTime(75.4), '01:15')
  assert.equal(formatTime(3725), '01:02:05')
})

test('nearest: сетка 3×2', () => {
  const box = (col, row) => ({ x: col * 110, y: row * 110, width: 100, height: 100 })
  const boxes = [box(0, 0), box(1, 0), box(2, 0), box(0, 1), box(1, 1), box(2, 1)]
  assert.equal(nearest(boxes[0], boxes, ARROWS.ArrowRight), 1)
  assert.equal(nearest(boxes[1], boxes, ARROWS.ArrowDown), 4)
  assert.equal(nearest(boxes[5], boxes, ARROWS.ArrowUp), 2)
  assert.equal(nearest(boxes[3], boxes, ARROWS.ArrowLeft), -1)
})

test('matchEpisode', () => {
  const files = (...paths) => paths.map((path, i) => ({ id: i + 1, path, length: 100 - i }))
  const find = (list, season, episode) => matchEpisode(list, { season, episode })?.path

  const pack = files('Show/Show.S01E01.1080p.mkv', 'Show/Show.S01E02.mkv', 'Show/Show.S02E01.mkv')
  assert.equal(find(pack, 1, 2), 'Show/Show.S01E02.mkv')
  assert.equal(find(pack, 2, 1), 'Show/Show.S02E01.mkv')
  assert.equal(find(pack, 2, 2), undefined)
  assert.equal(
    find(files('Show 1x11 1920x1080.mkv', 'Show 1x01 1920x1080.mkv'), 1, 1),
    'Show 1x01 1920x1080.mkv'
  )
  assert.equal(find(files('S01E01.mkv', 'sample-S01E01.mkv'), 1, 1), 'S01E01.mkv')

  const plain = files('Шоу/01. Пилот.mkv', 'Шоу/02. Дальше.mkv', 'Шоу/12. Финал.mkv')
  assert.equal(find(plain, 1, 2), 'Шоу/02. Дальше.mkv')
  assert.equal(find(plain, 2, 2), undefined)
  const folders = files('Шоу/Сезон 1/Серия 1.avi', 'Шоу/Сезон 2/Серия 1.avi')
  assert.equal(find(folders, 2, 1), 'Шоу/Сезон 2/Серия 1.avi')
  assert.equal(find(files('Show/Season 03/3 серия.mkv'), 3, 3), 'Show/Season 03/3 серия.mkv')
  assert.equal(find(files('a/01.mkv', 'b/01.mkv'), 1, 1), undefined)
})

test('isTorrentLink', () => {
  assert.ok(isTorrentLink('magnet:?xt=urn:btih:abc'))
  assert.ok(isTorrentLink('https://host/file.torrent?key=1'))
  assert.ok(!isTorrentLink('https://host/video.mkv'))
})

test('fullYears', () => {
  assert.equal(fullYears('1964-09-02', '2026-09-01'), 61)
  assert.equal(fullYears('1964-09-02', '2026-09-02'), 62)
})

test('сквозная нумерация серий', () => {
  const raw = [
    { number: 0, episodes: 5 },
    { number: 1, episodes: 61 },
    { number: 2, episodes: 16 },
    { number: 3, episodes: 14 }
  ]
  const onePiece = toSeasons(raw, { season: 3, episode: 90 })
  assert.deepEqual(
    onePiece.map((s) => s.first),
    [1, 1, 62, 78]
  )
  assert.deepEqual(
    onePiece.map((s) => s.aired),
    [5, 61, 16, 13]
  )
  const usual = toSeasons(raw, { season: 2, episode: 4 })
  assert.deepEqual(
    usual.map((s) => s.first),
    [1, 1, 1, 1]
  )
  assert.deepEqual(
    usual.map((s) => s.aired),
    [5, 61, 4, 0]
  )

  const watched = (season, episode) => ({
    episode: { season, episode },
    position: 95,
    duration: 100
  })
  assert.deepEqual(nextEpisode(onePiece, watched(1, 61)), { season: 2, episode: 62 })
  assert.deepEqual(nextEpisode(onePiece, watched(2, 62)), { season: 2, episode: 63 })
  assert.deepEqual(nextEpisode(onePiece, watched(2, 77)), { season: 3, episode: 78 })

  assert.equal(absoluteNumber(onePiece, { season: 2, episode: 62 }), 62)
  assert.equal(absoluteNumber(usual, { season: 2, episode: 1 }), 62)
  assert.equal(absoluteNumber(usual, { season: 0, episode: 1 }), undefined)
})

test('matchEpisode: имена аниме-раздач', () => {
  const find = (paths, season, episode, absolute) =>
    matchEpisode(
      paths.map((path, i) => ({ id: i, path, length: 1 })),
      { season, episode },
      absolute
    )?.path

  const subs = ['[Subs] Show - 04 (1080p) [AB12].mkv', '[Subs] Show - 05v2 (1080p) [CD34].mkv']
  assert.equal(find(subs, 1, 5), subs[1])
  assert.equal(find(subs, 2, 1, 5), subs[1])
  assert.equal(find(subs, 2, 5, 17), undefined)
  const brackets = ['[Raws][Show][04][1080p].mkv', '[Raws][Show][05][1080p].mkv']
  assert.equal(find(brackets, 1, 5), brackets[1])
  const long = ['Show - 1080 [1080p].mkv', 'Show - 1085 [1080p].mkv']
  assert.equal(find(long, 21, 1085, 1085), long[1])
  const second = ['Show 2nd Season/Show 2nd Season - 03.mkv']
  assert.equal(find(second, 2, 3, 15), second[0])
  assert.equal(find(second, 1, 3), undefined)
  assert.equal(find(['Шоу [ТВ-2]/03.mkv'], 2, 3, 15), 'Шоу [ТВ-2]/03.mkv')
  assert.equal(find(['Show/Show 1080p.mkv'], 1, 1), undefined)
  const tv2 = ['Show TV-2 [anidb2-1]/Show TV-2 01.mkv', 'Show TV-2 [anidb2-1]/Show TV-2 02.mkv']
  assert.equal(find(tv2, 2, 1), tv2[0])
  assert.equal(find(tv2, 1, 1), undefined)
  const through = ['Show S01E28.mkv', 'Show S01E29.mkv']
  assert.equal(find(through, 2, 1), undefined)
  assert.equal(
    matchEpisode(
      through.map((path, id) => ({ id, path, length: 1 })),
      { season: 2, episode: 1 },
      29
    )?.path,
    through[1]
  )
  const extras = ['Show/Show - 01.mkv', 'Show/NC/Show - NCOP - 01.mkv', 'Show/OVA/Show - 01.mkv']
  assert.equal(find(extras, 1, 1), extras[0])
})

test('сезоны аниме: деление одного сезона TMDB по перерывам в эфире', () => {
  const dates = ['2023-10-22', '2023-10-29', '2025-01-10', '2025-04-04', '2026-10-01', null]
  assert.deepEqual(seasonStarts(dates), [0, 2, 4])
  assert.deepEqual(seasonStarts([]), [])

  const raw = [
    { number: 0, name: 'Спецматериалы', episodes: 1, start: null },
    { number: 1, name: 'Сезон 1', episodes: 6, start: dates[0] }
  ]
  const split = toSeasons(raw, { season: 1, episode: 5 }, dates)
  assert.deepEqual(
    split.map((s) => [s.number, s.episodes, s.aired, s.start, s.source.offset]),
    [
      [0, 1, 1, null, 0],
      [1, 2, 2, '2023-10-22', 0],
      [2, 2, 2, '2025-01-10', 2],
      [3, 2, 1, '2026-10-01', 4]
    ]
  )
  assert.equal(absoluteNumber(split, { season: 3, episode: 1 }), 5)

  const watched = (season, episode) => ({
    episode: { season, episode },
    position: 95,
    duration: 100
  })
  assert.deepEqual(nextEpisode(split, watched(1, 2)), { season: 2, episode: 1 })
  assert.deepEqual(nextEpisode(split, watched(3, 1)), { season: 3, episode: 1 })
  assert.equal(toSeasons(raw, undefined, dates.slice(0, 2))[1].name, 'Сезон 1')

  assert.deepEqual(fromTmdb(split, { season: 1, episode: 2 }), { season: 1, episode: 2 })
  assert.deepEqual(fromTmdb(split, { season: 1, episode: 6 }), { season: 3, episode: 2 })
  assert.deepEqual(fromTmdb(split, { season: 2, episode: 1 }), { season: 2, episode: 1 })
})

test('searchTitles, animeByDate', () => {
  assert.deepEqual(searchTitles('Матрица', 'The Matrix', 'The Matrix'), ['The Matrix', 'Матрица'])
  assert.deepEqual(searchTitles('Мой брат', 'Мой брат', 'My Brother'), ['Мой брат'])
  assert.deepEqual(searchTitles('Покемон', 'ポケットモンスター', 'Pokémon'), ['Pokemon', 'Покемон'])
  assert.deepEqual(searchTitles('NARUTO', 'ナルト', 'Naruto'), ['Naruto'])
  assert.deepEqual(searchTitles('Игра в кальмара', '오징어 게임'), ['Игра в кальмара'])

  const anime = [
    { name: 'Frieren Mini', kind: 'ona', start: '2023-10-11' },
    { name: 'Frieren', kind: 'tv', start: '2023-09-29' },
    { name: 'Frieren 2nd Season', kind: 'tv', start: '2026-01-16' },
    { name: 'Frieren Movie', kind: 'movie', start: '2026-01-20' },
    { name: 'Без даты', kind: 'tv', start: null },
    { name: 'Frieren PV', kind: 'pv', start: '2020-01-01' }
  ]
  assert.equal(animeByDate(anime, 'tv', '2023-09-29')?.name, 'Frieren')
  assert.equal(animeByDate(anime, 'tv', '2026-01-16')?.name, 'Frieren 2nd Season')
  assert.equal(animeByDate(anime, 'movie', '2026-01-16')?.name, 'Frieren Movie')
  assert.equal(animeByDate(anime, 'tv', '2020-01-01'), undefined)
  assert.equal(animeByDate(anime, 'tv', null), undefined)
})

test('plainStreamUrl', () => {
  assert.equal(
    plainStreamUrl(
      'http://h:1/stream/%5BA%5D%20%D0%A8%D0%BE%D1%83%20-%2001.mkv?link=ab&index=1&play'
    ),
    'http://h:1/stream/_A_-_01.mkv?link=ab&index=1&play'
  )
  assert.equal(plainStreamUrl('http://h/my%20film.mkv'), 'http://h/my%20film.mkv')
})

test('parseReleases', () => {
  const jackett = {
    Results: [
      { Title: 'A', Link: 'http://j/dl/a', MagnetUri: null, Size: 10, Seeders: 1, Tracker: 'x' },
      { Title: 'B', Link: null, MagnetUri: 'magnet:b', Size: null, Seeders: 7, Tracker: 'y' },
      { Title: 'без ссылки', Link: null, MagnetUri: null, Seeders: 99 }
    ]
  }
  const pick = ({ title, link, size, seeders, tracker }) => ({
    title,
    link,
    size,
    seeders,
    tracker
  })
  assert.deepEqual(parseReleases(JSON.stringify(jackett)).map(pick), [
    { title: 'B', link: 'magnet:b', size: 0, seeders: 7, tracker: 'y' },
    { title: 'A', link: 'http://j/dl/a', size: 10, seeders: 1, tracker: 'x' }
  ])
  const prowlarr = [
    {
      title: 'C',
      magnetUrl: 'http://p/m',
      downloadUrl: 'http://p/d',
      size: 5,
      seeders: 2,
      indexer: 'z',
      protocol: 'torrent'
    },
    { title: 'nzb', downloadUrl: 'http://p/n', protocol: 'usenet' }
  ]
  assert.deepEqual(parseReleases(JSON.stringify(prowlarr)).map(pick), [
    { title: 'C', link: 'http://p/m', size: 5, seeders: 2, tracker: 'z' }
  ])
  assert.throws(() => parseReleases('<html>вход</html>'))
})

test('parseTitle: названия с трекеров', () => {
  const parse = (title) => {
    const { quality, source, voices, seasons, episodes } = parseTitle(title)
    const range = episodes && [episodes.first, episodes.last, episodes.total].join()
    return [quality, source, voices.join(), seasons.join(), range]
  }
  assert.deepEqual(
    parse(
      'Фрирен (1 сезон: 1-28 серии из 28) / Frieren / 2023 / ДБ (StudioBand), ЛМ, СТ / HEVC / WEBRip (1080p)'
    ),
    [1080, 'WEBRip', 'dub,multi,sub,StudioBand', '1', '1,28,28']
  )
  assert.deepEqual(
    parse('Фрирен (ТВ-2) / Frieren 2nd Season [TV] [10 из 10] [JAP+Sub] [2026, WEB-DL] [1080p]'),
    [1080, 'WEB-DL', 'sub', '2', '1,10,10']
  )
  assert.deepEqual(
    parse('Fallout [02x01-05 из 08] (2025) UHD WEB-DL-HEVC 2160p от Jaskier | 4K | P'),
    [2160, 'WEB-DL', 'multi,Jaskier', '2', '1,5,8']
  )
  assert.deepEqual(parse('Во все тяжкие (1-5 сезоны: 1-62 серии из 62) / BDRip | Кубик в Кубе'), [
    undefined,
    'BDRip',
    'Кубик в Кубе',
    '1,2,3,4,5',
    '1,62,62'
  ])
  assert.deepEqual(parse('Show.S03E04.1080p.WEB-DL'), [1080, 'WEB-DL', '', '3', '4,4,'])
  assert.equal(parse('Фрирен [TV+Special] [28+11 из 28+11]')[4], '1,28,28')
  assert.deepEqual(parse('El Camino: фильм по мотивам с субтитрами'), [
    undefined,
    undefined,
    'sub',
    '',
    undefined
  ])
  assert.deepEqual(parse('Mob Psycho 100 720p'), [720, undefined, '', '', undefined])

  const numbers = (title) => parse(title).slice(3)
  assert.deepEqual(numbers('[Erai-raws] Frieren 2nd Season - 09 [1080p][15B7C196]'), ['2', '9,9,'])
  assert.deepEqual(numbers('[SubsPlease] Frieren S2 - 06 (1080p) [31F231BC].mkv'), ['2', '6,6,'])
  assert.deepEqual(numbers('[Erai-raws] Spy x Family Season 3 - 10v2 [1080p]'), ['3', '10,10,'])
  assert.deepEqual(numbers('[SubsPlease] Frieren - 21 (1080p) [CD26CDE9].mkv'), ['', '21,21,'])
  assert.deepEqual(numbers('[ToonsHub] One Piece EP1164 1080p WEB-DL'), ['', '1164,1164,'])
  assert.deepEqual(numbers('SPY.x.FAMILY.S01E13-E25.1080p.BluRay'), ['1', '13,25,'])
  assert.deepEqual(numbers('Show S02E05-1080p'), ['2', '5,5,'])
  assert.deepEqual(numbers('[SubsPlease] Frieren S2 (01-10) (1080p) [Batch]'), ['2', '1,10,'])
  assert.deepEqual(numbers('[Trix] Kimetsu no Yaiba S01-05 (BD 1080p)'), ['1,2,3,4,5', undefined])
  assert.deepEqual(numbers('[EMBER] Spy x Family (2022-2023) (Season 1 + 2 + Movie)'), [
    '1,2',
    undefined
  ])
  assert.deepEqual(numbers('Demon Slayer S1+S2+S3 + Movie [BD][1080p]'), ['1,2,3', undefined])
})

test('фильтры раздач', () => {
  const Results = [
    {
      Title: 'A [02x01-04 из 10]',
      Link: '1',
      info: { voices: ['Студийная Банда', 'Своя'], quality: 480 },
      ffprobe: [{ codec_type: 'video', width: 1920 }]
    },
    { Title: 'A 720p DUB', Link: '2', info: { seasons: [] } },
    { Title: 'A (сезоны 1-2) 2160p DUB', Link: '3' }
  ]
  const all = parseReleases(JSON.stringify({ Results }))
  assert.deepEqual(
    all.map((r) => r.quality),
    [1080, 720, 2160]
  )
  assert.deepEqual(all[0].voices, ['StudioBand', 'Своя'])
  const links = (filter) => filterReleases(all, filter).map((r) => r.link)
  assert.deepEqual(links({ season: 2 }), ['1', '3'])
  assert.deepEqual(links({ season: 1 }), ['2', '3'])
  assert.deepEqual(links({ season: 1, quality: 720 }), ['2'])
  assert.deepEqual(filterValues(all, {}, 'quality'), [2160, 1080, 720])
  assert.deepEqual(filterValues(all, { season: 2 }, 'voice'), ['StudioBand', 'Своя', 'dub'])
  assert.deepEqual(filterValues(all, { voice: 'dub', season: 1 }, 'season'), [1, 2])
})

test('episodesIn: серии раздачи в нумерации приложения', () => {
  const season = (number, episodes, first = 1) => ({ number, episodes, first })
  const seasons = [season(0, 3), season(1, 28), season(2, 10)]
  const refs = (paths, trusted = true, list = seasons) => {
    const found = episodesIn(
      paths.map((path, id) => ({ id, path, length: 1 })),
      list,
      trusted
    )
    return paths.map((_, id) => {
      const ref = found.get(id)
      return ref && `${ref.season}x${ref.episode}`
    })
  }
  assert.deepEqual(refs(['A.S01E28.mkv', 'A.S02E04.mkv', 'A.S02E11.mkv', 'A.S01E00.mkv']), [
    '1x28',
    '2x4',
    undefined,
    undefined
  ])
  assert.deepEqual(refs(['A.S01E29.mkv', 'A.S01E39.mkv']), ['2x1', undefined])
  assert.deepEqual(refs(['[G] A - 28.mkv', '[G] A - 30.mkv', 'A OVA 1.mkv']), [
    '1x28',
    '2x2',
    undefined
  ])
  assert.deepEqual(refs(['01.mkv', '02.mkv'], false), [undefined, undefined])
  assert.deepEqual(refs(['Season 2/01.mkv'], false), ['2x1'])
  assert.deepEqual(
    refs(['[G] A - 62.mkv', 'A - 61.mkv'], true, [season(1, 61), season(2, 16, 62)]),
    ['2x62', '1x61']
  )
  assert.deepEqual(refs(['Movie.2020.mkv'], true, []), [undefined])
})

test('раздачи с нужной серией сверху', () => {
  const seasons = [
    { number: 1, episodes: 28, first: 1 },
    { number: 2, episodes: 10, first: 1 }
  ]
  const wanted = wantedEpisode(seasons, { season: 2, episode: 10 })
  const fit = (title) => fitOf(parseTitle(title), wanted)
  assert.equal(fit('Frieren 2nd Season - 10 [1080p]'), 3)
  assert.equal(fit('Frieren S2 (01-10) (1080p)'), 3)
  assert.equal(fit('Frieren S2 - 38 (1080p)'), 3)
  assert.equal(fit('Frieren (Season 02) [1080p] (Batch)'), 2)
  assert.equal(fit('Frieren - 38 (1080p)'), 1)
  assert.equal(fit('Frieren S2 - 09 (1080p)'), 0)
  assert.equal(fit('Frieren - 10 (1080p)'), 0)
  assert.equal(fit('Frieren S01 1080p'), 0)

  const names = [
    'S2 - 09 (1080p)',
    'S2 (1080p)',
    ' - 38 (1080p)',
    'S1 - 10 (1080p)',
    'S2 - 10 (1080p)'
  ]
  const all = names.map((title, i) => ({
    ...parseTitle(`A ${title}`),
    title,
    seeders: 9 - i,
    size: 1
  }))
  const shown = sortReleases(filterReleases(all, { season: 2 }, wanted), {}, wanted)
  assert.deepEqual(
    shown.map((r) => r.title),
    [names[4], names[1], names[2], names[0]]
  )

  const through = wantedEpisode([{ number: 2, episodes: 12, first: 13 }], {
    season: 2,
    episode: 15
  })
  assert.equal(fitOf(parseTitle('A S2 - 03 (1080p)'), through), 3)
})

test('sortReleases: любимое сверху, мёртвые раздачи не поднимаем', () => {
  const release = (link, seeders, size, quality, voices = []) => ({
    link,
    seeders,
    size,
    quality,
    voices
  })
  const all = [
    release('a', 90, 1, 720),
    release('b', 50, 9, 1080),
    release('c', 10, 5, 720, ['AniLibria']),
    release('d', 5, 7, 1080, ['AniLibria']),
    release('e', 0, 8, 1080, ['AniLibria'])
  ]
  const order = (prefer) =>
    sortReleases(all, prefer)
      .map((r) => r.link)
      .join('')
  assert.equal(order({}), 'abcde')
  assert.equal(order({ sort: 'size' }), 'bedca')
  assert.equal(order({ voice: 'AniLibria' }), 'cdabe')
  assert.equal(order({ voice: 'AniLibria', quality: 1080 }), 'dcbae')
})

test('withPrefer: сохранённый выбор виден в фильтрах, но не прячет нужную серию', () => {
  const all = [
    'A S2 [01-06 из 10] WEBRip 1080p | AniLibria',
    'A S2 [01-05 из 10] WEBRip 720p | Дубляж'
  ].map((title) => ({ ...parseTitle(title), title, seeders: 1, size: 1 }))
  const wanted = (episode) => ({ season: 2, numbers: [episode] })
  const prefer = { voice: 'dub', quality: 720 }

  assert.deepEqual(withPrefer(all, {}, prefer, wanted(5)), prefer)
  assert.equal(withPrefer(all, {}, prefer, wanted(6)).voice, undefined)
  assert.equal(withPrefer(all, { voice: null }, prefer, wanted(5)).voice, null)
  assert.equal(withPrefer([], {}, prefer).voice, undefined)
})

test('ageRating: своя страна, потом США, пустые и NR пропускаем', () => {
  const all = [
    { country: 'US', rating: 'NR' },
    { country: 'US', rating: 'R' },
    { country: 'RU', rating: '' },
    { country: 'RU', rating: '18+' },
    { country: 'DE', rating: '16' }
  ]
  assert.equal(ageRating(all, 'ru-RU'), '18+')
  assert.equal(ageRating(all, 'de-DE'), '16+')
  assert.equal(ageRating(all, 'fr-FR'), 'R')
  assert.equal(ageRating([], 'ru-RU'), null)
})

test('mergeHistory: новее выигрывает, источник остаётся здешний', () => {
  const own = {
    'movie-1': entry(film(1), 10, 5),
    'tv-1-s1e1': entry(show, 95, 9, { season: 1, episode: 1 })
  }
  const imported = [
    entry(film(1), 40, 6),
    entry(show, 20, 8, { season: 1, episode: 1 }),
    entry(film(2), 30, 1)
  ]
  const merged = mergeHistory(own, imported)
  assert.deepEqual(
    Object.entries(merged).map(([key, e]) => [key, e.position, e.source]),
    [
      ['movie-1', 40, '/x.mkv'],
      ['tv-1-s1e1', 95, '/x.mkv'],
      ['movie-2', 30, '']
    ]
  )
})

test('lastAired', () => {
  const season = (number, episodes, aired, first = 1) => ({ number, episodes, aired, first })
  assert.deepEqual(
    lastAired([season(0, 3, 3), season(1, 28, 28), season(2, 10, 4), season(3, 5, 0)]),
    {
      season: 2,
      episode: 4
    }
  )
  assert.deepEqual(lastAired([season(1, 61, 61), season(2, 16, 3, 62)]), { season: 2, episode: 64 })
  assert.equal(lastAired([season(0, 3, 3), season(1, 8, 0)]), undefined)
})

test('pickCrew: у аниме режиссёр сериала, у обычного сериала — кто снял больше серий', () => {
  const c = (id, job, episodes) => ({ id, name: `n${id}`, job, episodes })
  const brief = (credits) => pickCrew(credits).map((g) => [g.role, g.people.map((p) => p.id)])
  assert.deepEqual(
    brief([c(1, 'Director', 5), c(2, 'Series Director', 10), c(3, 'Series Director', 28)]),
    [['director', [3, 2]]]
  )
  assert.deepEqual(
    brief([...[1, 2, 3, 4, 5].map((n) => c(n, 'Director', n)), c(9, 'Creator'), c(8, 'Thanks')]),
    [
      ['creator', [9]],
      ['director', [5, 4, 3, 2]]
    ]
  )
  assert.deepEqual(brief([c(1, 'Writer', 3), c(1, 'Writer', 1), c(2, 'Writer', 2)]), [
    ['writer', [1, 2]]
  ])
  assert.deepEqual(brief([]), [])
})

test('personRoles: первой та роль, которой человек известен', () => {
  assert.deepEqual(personRoles(['Director', 'Writer', 'Thanks'], true, 'Directing'), [
    'director',
    'writer',
    'actor'
  ])
  assert.deepEqual(personRoles(['Director', 'Creator'], true, 'Acting'), [
    'actor',
    'creator',
    'director'
  ])
  assert.deepEqual(personRoles(['Comic Book'], false, 'Writing'), ['story'])
  assert.deepEqual(personRoles(['Thanks'], false, 'Crew'), [])
  assert.ok(hasRole('director', 'Series Director') && !hasRole('actor', 'Director'))
})

test('readableNames: иероглифы меняются на латиницу, остальное не трогаем', () => {
  assert.deepEqual(['奥井敦', '노승국', 'Дзё Хисаиши', 'Vanja Černjul', 'R2-D2'].map(isForeign), [
    true,
    true,
    false,
    false,
    false
  ])
  const people = [
    { id: 1, name: '奥井敦' },
    { id: 2, name: 'Дзё Хисаиши' },
    { id: 3, name: '高瀬丸' }
  ]
  const english = [
    { id: 1, name: 'Atsushi Okui' },
    { id: 2, name: 'Joe Hisaishi' }
  ]
  assert.deepEqual(
    readableNames(people, english).map((p) => p.name),
    ['Atsushi Okui', 'Дзё Хисаиши', '高瀬丸']
  )
})

test('animeParts: какой записи Shikimori соответствует серия', () => {
  const a = (id, start, episodes, kind = 'tv', aired = episodes) => ({
    id,
    name: `a${id}`,
    kind,
    start,
    episodes,
    aired
  })
  const s = (number, episodes, start) => ({ number, episodes, start, first: 1, aired: episodes })
  const brief = (parts) => parts.map((p) => [p.anime.id, p.offset])
  const find = (parts, index) => partWith(parts, index)?.anime.id

  const frieren = [s(1, 28, '2023-09-29'), s(2, 10, '2026-01-16')]
  const one = [a(1, '2023-09-29', 28), a(2, '2026-01-16', 10), a(9, '2023-10-11', 24, 'ona')]
  assert.deepEqual(brief(animeParts(one, frieren, frieren[0])), [[1, 0]])
  assert.deepEqual(brief(animeParts(one, frieren, frieren[1])), [[2, 0]])

  const spy = [s(0, 3, '2022-04-09'), s(1, 25, '2022-04-09')]
  const dates = Array.from({ length: 25 }, (_, i) => (i < 12 ? '2022-05-01' : '2022-10-01'))
  const split = animeParts([a(1, '2022-04-09', 12), a(2, '2022-10-01', 13)], spy, spy[1], dates)
  assert.deepEqual(brief(split), [
    [1, 0],
    [2, 12]
  ])
  assert.deepEqual(
    [1, 12, 13, 25, 26].map((n) => find(split, n)),
    [1, 1, 2, 2, undefined]
  )
  assert.equal(find(animeParts([a(1, '2022-04-09', 12)], spy, spy[1], dates), 13), undefined)
  assert.deepEqual(animeParts(one, spy, spy[0]), [])

  const naruto = [s(1, 57, '2002-10-03'), s(2, 43, '2003-11-05'), s(3, 120, '2004-09-01')]
  const all = [a(1, '2002-10-03', 220), a(2, '2003-12-20', 1, 'ova')]
  const third = animeParts(all, naruto, naruto[2])
  assert.deepEqual(brief(third), [[1, -100]])
  assert.equal(partWith(third, 120).anime.id, 1)
  const piece = animeParts([a(1, '2002-10-03', 0, 'tv', 1150)], naruto, naruto[1])
  assert.deepEqual(brief(piece), [[1, -57]])
  assert.equal(find(piece, 43), 1)
})

test('merge: слушаем того, кто изменился с прошлой сверки', () => {
  const rate = (status, episodes) => ({ status, episodes })
  const push = (...args) => merge(...args).push
  const pull = (...args) => merge(...args).pull
  const all = progress(rate('completed', 0))

  assert.deepEqual(push(null, undefined, 0, 12), rate('watching', 0))
  assert.deepEqual(push(null, undefined, 12, 12), rate('completed', 12))
  assert.deepEqual(push(null, undefined, 1151, 0), rate('watching', 1151))
  assert.equal(push(null, undefined, -1, 12), null)
  assert.deepEqual(merge(rate('watching', 5), undefined, 7, 12), {
    pull: { upTo: 5, exact: false },
    push: rate('watching', 7)
  })
  assert.deepEqual(merge(rate('completed', 12), undefined, 3, 12), {
    pull: { upTo: all, exact: false },
    push: null
  })

  const five = { remote: 5, local: 5 }
  assert.deepEqual(merge(rate('watching', 5), five, 5, 12), { pull: null, push: null })
  assert.deepEqual(push(rate('on_hold', 5), five, 6, 12), rate('watching', 6))
  assert.deepEqual(push(rate('planned', 0), { remote: -1, local: -1 }, 0, 12), rate('watching', 0))
  assert.deepEqual(push(rate('watching', 5), five, 4, 12), rate('watching', 4))
  assert.deepEqual(push(rate('completed', 12), { remote: all, local: 12 }, -1, 12), {
    status: 'planned',
    episodes: 0
  })
  assert.deepEqual(merge(rate('completed', 13), { remote: all, local: 11 }, 12, 13), {
    pull: null,
    push: null
  })

  assert.deepEqual(pull(rate('watching', 8), five, 5, 12), { upTo: 8, exact: true })
  assert.deepEqual(pull(rate('watching', 2), five, 5, 12), { upTo: 2, exact: true })
  assert.deepEqual(merge(rate('watching', 2), five, 6, 12), {
    pull: { upTo: 2, exact: false },
    push: rate('watching', 6)
  })
  assert.deepEqual(merge(null, five, 5, 12), { pull: null, push: null })

  const seen = { remote: 0, local: 12 }
  assert.equal(push(rate('rewatching', 0), seen, 12, 12, 0), null)
  assert.deepEqual(push(rate('rewatching', 0), seen, 12, 12, 1), rate('rewatching', 1))
  assert.deepEqual(push(rate('rewatching', 11), seen, 12, 12, 12), rate('completed', 12))
})

test('linkEpisodes: серии TMDB по записям Shikimori', () => {
  const season = (number, first, episodes) => ({ number, first, episodes })
  const part = (id, offset, episodes) => ({ anime: { id, episodes }, offset })
  const links = linkEpisodes([
    [season(0, 1, 3), []],
    [season(1, 1, 25), [part(1, 0, 12), part(2, 12, 13)]],
    [season(2, 26, 10), [part(3, 0, 20)]],
    [season(3, 36, 10), [part(3, -10, 20)]]
  ])
  assert.deepEqual(
    links.map((l) => [l.anime.id, l.episodes.size]),
    [
      [1, 12],
      [2, 13],
      [3, 20]
    ]
  )
  assert.deepEqual(links[1].episodes.get(1), { season: 1, episode: 13 })
  assert.deepEqual(links[2].episodes.get(11), { season: 3, episode: 36 })
})

test('ownAnime: чужие тайтлы из нечёткого поиска отбрасываем, свою франшизу оставляем', () => {
  const a = (id, titles, franchise = null) => ({ id, titles, franchise })
  const ids = (found, titles) => ownAnime(found, titles).map((x) => x.id)
  assert.deepEqual(
    ids(
      [
        a(1, ['Mushoku Tensei', '無職転生 〜異世界行ったら本気だす〜'], 'mushoku'),
        a(2, ['Mushoku Tensei II'], 'mushoku'),
        a(3, ['Saijo no Osewa', '才女のお世話']),
        a(4, ['Eris no Goblin Toubatsu'], 'mushoku')
      ],
      ['無職転生 ～異世界行ったら本気だす～', 'Mushoku Tensei: Jobless Reincarnation']
    ),
    [1, 2, 4]
  )
  assert.deepEqual(ids([a(1, ['Death Note', 'デスノート'])], ['DEATH NOTE', 'DEATH NOTE']), [1])
  assert.deepEqual(ids([a(1, ['K']), a(2, ['Kaiji']), a(3, ['～'])], ['K', 'K']), [1])
})

test('period: год и время года для топов аниме', () => {
  assert.equal(period(), undefined)
  assert.equal(period(undefined, '2016'), '2016')
  assert.equal(period('fall', '2016'), 'fall_2016')
  const winters = period('winter', undefined, 2026).split(',')
  assert.deepEqual(winters.slice(0, 2), ['winter_2029', 'winter_2028'])
  assert.equal(winters.at(-1), 'winter_1961')
})

test('cardTitles: без номера сезона', () => {
  const titles = [
    'Sousou no Frieren 2nd Season',
    '葬送のフリーレン 第2期',
    'Mob Psycho 100 III',
    'K'
  ]
  assert.deepEqual(cardTitles({ titles }), [
    ...titles,
    'Sousou no Frieren',
    '葬送のフリーレン',
    'Mob Psycho 100'
  ])
})

test('filtersFor: разные ответы на один вопрос не пересекаются', () => {
  const now = new Date('2026-12-25')
  const others = (question, answers) => optionsOf(question, answers).filter((o) => o !== 'any')

  for (const [type, genres] of [
    ['movie', [12, 14, 18, 27, 28, 35, 53, 878, 10751]],
    ['tv', [18, 35, 80, 9648, 10759, 10765, 10766]]
  ]) {
    const moods = others('mood', {}).map((mood) => filtersFor({ type, mood }, now)[type])
    for (let set = 0; set < 2 ** genres.length; set++) {
      const title = {
        genre_ids: genres.filter((_, i) => set & (2 ** i)),
        original_language: 'en',
        vote_average: 8,
        vote_count: 1000,
        release_date: '2020-01-01'
      }
      assert.ok(moods.filter((mood) => fits(mood, title)).length <= 1, String(title.genre_ids))
    }
  }

  const [recent, modern, classic] = ['new', 'modern', 'classic'].map(
    (age) => filtersFor({ age }, now).movie
  )
  assert.deepEqual([recent.from, recent.to], ['2024-12-25', '2026-12-25'])
  assert.deepEqual([modern.from, modern.to], ['2000-01-01', '2024-12-24'])
  assert.equal(classic.to, '1999-12-31')

  for (const age of ['new', 'modern']) {
    const [known, rare] = ['known', 'rare'].map((fame) => filtersFor({ age, fame }, now).movie)
    assert.equal(rare['vote_count.lte'] + 1, known['vote_count.gte'])
  }

  for (const type of optionsOf('type', {}))
    for (const time of optionsOf('time', { type })) {
      const kinds = Object.keys(filtersFor({ type, time }, now))
      assert.ok(kinds.length, `${type} ${time}`)
      if (type === 'movie' || type === 'tv') assert.deepEqual(kinds, [type])
    }
})

test('rightLength: длина по самому тайтлу, а не по поиску TMDB', () => {
  const long = (minutes) => ({ runtime: { hours: 2, minutes }, seasons: [], status: null })
  assert.equal(rightLength(long(16), 'long'), false)
  assert.equal(rightLength(long(16), 'normal'), true)
  assert.equal(rightLength(long(21), 'long'), true)
  assert.equal(rightLength({ runtime: null, seasons: [], status: null }, 'short'), false)
  assert.equal(rightLength({ runtime: null, seasons: [], status: null }), true)
  const series = { runtime: null, seasons: [{ number: 0 }, { number: 1 }], status: 'ended' }
  assert.equal(rightLength(series, 'mini'), true)
  assert.equal(rightLength(series, 'ended'), true)
  assert.equal(rightLength(series, 'running'), false)
})

test('insertAfter: похожее встаёт за карточкой на экране', () => {
  const ids = (items) => items.map((i) => i.id)
  assert.deepEqual(ids(insertAfter([film(1), film(2)], film(1), [film(3)])), [1, 3, 2])
  assert.deepEqual(ids(insertAfter([film(1)], { ...film(1), type: 'tv' }, [film(3)])), [1])
})

test('franchiseTitle: убирает только приписку «Коллекция» в конце', () => {
  assert.deepEqual(
    [
      'Матрица (Коллекция)',
      'Планета обезьян (Перезапуск) | (Коллекция)',
      'The Matrix Collection',
      'Collection',
      'Aile Arasında Koleksiyonu'
    ].map(franchiseTitle),
    [
      'Матрица',
      'Планета обезьян (Перезапуск)',
      'The Matrix',
      'Collection',
      'Aile Arasında Koleksiyonu'
    ]
  )
})

test('вселенная фильма по ключевым словам', () => {
  assert.equal(universeOf([{ id: 1 }, { id: 180547 }]), 'marvel')
  assert.equal(universeOf([{ id: 1 }]), null)
})

test('просмотрено целиком: нужны все вышедшие серии', () => {
  const refs = [1, 2].map((episode) => ({ season: 1, episode }))
  const first = { 'tv-1-s1e1': entry(show, 95, 1, refs[0]) }
  assert.equal(allWatched(first, show, refs), false)
  assert.equal(allWatched({ ...first, 'tv-1-s1e2': entry(show, 95, 1, refs[1]) }, show, refs), true)
  assert.equal(allWatched({}, show, []), false)
})

test('своя оценка не затирает чужую на Shikimori', () => {
  assert.equal(scoreToSend(8, 0, undefined, false), 8)
  assert.equal(scoreToSend(8, 6, undefined, false), undefined)
  assert.equal(scoreToSend(8, 6, undefined, true), 8)
  assert.equal(scoreToSend(8, 5, 8, true), undefined)
  assert.equal(scoreToSend(9, 8, 8, false), 9)
  assert.equal(scoreToSend(undefined, 8, 8, true), 0)
  assert.equal(scoreToSend(undefined, 7, undefined, true), undefined)
})

test('оценка сезона относится к аниме, только если оно целиком внутри сезона', () => {
  const link = (...episodes) => ({ episodes: new Map(episodes.map((e, i) => [i + 1, e])) })
  const ep = (season) => ({ season, episode: 1 })
  assert.equal(seasonOf(link(ep(2), ep(2))), 2)
  assert.equal(seasonOf(link(ep(0))), 0)
  assert.equal(seasonOf(link(ep(1), ep(2))), undefined)
  assert.equal(seasonOf(link(undefined)), undefined)
})

test('озвучка и субтитры отдельными файлами', () => {
  const paths = [
    'Show/Show - 01.mkv',
    'Show/Show - 02.mkv',
    'Show/Rus Sound/[AniLibria]/Show - 01.mka',
    'Show/Rus Sound/[AniLibria]/Show - 02.mka',
    'Show/Show - 01.ru.srt',
    'Show/Fonts/a.ttf',
    'Show/OST/Show - 1.flac'
  ]
  const files = paths.map((path, id) => ({ id, path, length: 1 }))
  const videos = withTracks(files, (path) => path.endsWith('.mkv'))
  assert.deepEqual(
    videos.map((v) => [v.audio.map((t) => [t.id, t.label]), v.subtitles.map((t) => t.label)]),
    [
      [
        [
          [2, 'AniLibria'],
          [6, 'OST']
        ],
        ['ru']
      ],
      [[[3, 'AniLibria']], []]
    ]
  )
  assert.equal(chosenTracks(videos[1], { audio: 'AniLibria' }).audio.id, 3)
  assert.deepEqual(chosenTracks(videos[0]), { audio: undefined, subtitles: undefined })
})

test('раздача из ссылки TorrServer', () => {
  const hash = 'a'.repeat(40)
  assert.equal(torrentOf(`http://x:5665/stream/a.mkv?link=${hash}&index=1&play`), hash)
  assert.equal(torrentOf('/home/a.mkv'), undefined)
})

test('язык первого запуска берётся из системы', () => {
  const languages = (locale) => {
    const { language, contentLanguage } = configFor(locale)
    return [language, contentLanguage]
  }
  assert.deepEqual(languages('ru'), ['ru-RU', 'ru-RU'])
  assert.deepEqual(languages('ru-UA'), ['ru-RU', 'ru-RU'])
  assert.deepEqual(languages('de-DE'), ['en-US', 'de-DE'])
  assert.deepEqual(languages('run-BI'), ['en-US', 'en-US'])
  assert.deepEqual(languages(''), ['en-US', 'en-US'])
})

test('mirrorUrl: зеркало с версией и путём или без них', () => {
  const api = 'https://api.themoviedb.org/3/movie/603?language=ru-RU'
  for (const mirror of ['http://a.top', 'http://a.top/', 'http://a.top/3', 'http://a.top/3/']) {
    assert.equal(mirrorUrl(mirror, api), 'http://a.top/3/movie/603?language=ru-RU')
  }
  const image = 'https://image.tmdb.org/t/p/w342/a.jpg'
  assert.equal(mirrorUrl('https://b.red/t/p/', image), 'https://b.red/t/p/w342/a.jpg')
  assert.equal(mirrorUrl('https://c.dev/tmdb', image), 'https://c.dev/tmdb/t/p/w342/a.jpg')
})

test('Кинопоиск: оценки и номера со страницы', () => {
  const xml = (kp, imdb) =>
    `<rating><kp_rating num_vote="5">${kp}</kp_rating><imdb_rating num_vote="7">${imdb}</imdb_rating></rating>`
  assert.deepEqual(parseScores(xml('8.501', '8.7')), { kinopoisk: 8.501, imdb: 8.7 })
  assert.deepEqual(parseScores(xml('0', '6')), { kinopoisk: undefined, imdb: 6 })
  assert.deepEqual(parseScores('<html>'), { kinopoisk: undefined, imdb: undefined })
  const page =
    '<a href="/film/301/">a</a><a href="https://www.kinopoisk.ru/series/464963/">b</a><a href="/film/301/votes/">c</a><a href="/name/7836/">d</a>'
  assert.deepEqual(kinopoiskIds(page), ['301', '464963'])
})

test('MyShows: серии сопоставляются, сезон с другой разбивкой пропускаем', () => {
  const season = (number, episodes, first = 1) => ({ number, episodes, first })
  const theirs = (seasonNumber, count) =>
    Array.from({ length: count }, (_, i) => ({
      id: seasonNumber * 100 + i + 1,
      seasonNumber,
      episodeNumber: i + 1,
      isSpecial: false
    }))
  const special = { id: 1, seasonNumber: 1, episodeNumber: 0, isSpecial: true }
  const seasons = [season(0, 5), season(1, 2), season(2, 3, 3), season(3, 1)]
  const refs = matchEpisodes(seasons, [special, ...theirs(1, 2), ...theirs(2, 1), ...theirs(3, 2)])
  assert.deepEqual(
    [...refs],
    [
      [101, { season: 1, episode: 1 }],
      [102, { season: 1, episode: 2 }],
      [201, { season: 2, episode: 3 }]
    ]
  )
})

test('MyShows: побеждает та сторона, что изменилась', () => {
  const merge = (local, remote, agreed) =>
    mergeWatched([1, 2, 3], new Set(local), new Set(remote), new Set(agreed))
  const none = { pull: [], drop: [], push: [], unpush: [] }
  assert.deepEqual(merge([1], [2], []), { ...none, pull: [2], push: [1] })
  assert.deepEqual(merge([1, 2], [1], [1, 2]), { ...none, drop: [2] })
  assert.deepEqual(merge([1], [1, 2], [1, 2]), { ...none, unpush: [2] })
  assert.deepEqual(merge([1, 2], [1, 2], []), none)
})

test('Letterboxd: оценка из архива, половинки звёзд — баллы', () => {
  const [good, plain] = letterboxdFilms({
    watched: 'Date,Name,Year\n2024-01-01,Drive,2011\n2024-01-01,Dune,2021',
    ratings: 'Date,Name,Year,Rating\n2024-01-01,Drive,2011,3.5'
  })
  assert.equal(good.rating, 7)
  assert.ok(!('rating' in plain))
  assert.deepEqual([undefined, 1, 7, 10].map(toFive), [undefined, 1, 4, 5])
})

test('настройки: выключенная сверка с Shikimori остаётся выключенной', () => {
  const [, split] = migrations
  const parts = ({ shikimoriWatched, shikimoriRatings, shikimoriPlanned }) =>
    [shikimoriWatched, shikimoriRatings, shikimoriPlanned].join()
  assert.equal(parts(split({ shikimoriSync: false })), 'false,false,false')
  assert.equal(parts(split({})), 'true,true,true')
})

test('биография: разделы с эмодзи разбираются, другой текст остаётся целым', () => {
  const { about, awards, projects, facts } = parseBiography(
    '💥Родилась в 1984-ом.\n\n🏆Главные награды🏆: Тони (2010) [Вид с моста], Эмми (2019, 2021) [Любовь, смерть и роботы], Звезда на Аллее славы (2012).\n\n🎬Главные проекты🎬: «Лжец, лжец» (1997), «Соник в кино»\n\n⭐Интересный факт⭐: Подала в суд: на Disney'
  )
  assert.equal(about, 'Родилась в 1984-ом.')
  assert.deepEqual(
    awards.map((a) => [a.name, a.year, a.work]),
    [
      ['Тони', '2010', 'Вид с моста'],
      ['Эмми', '2019, 2021', 'Любовь, смерть и роботы'],
      ['Звезда на Аллее славы', '2012', undefined]
    ]
  )
  assert.deepEqual(
    projects.map((p) => [p.name, p.year]),
    [
      ['Лжец, лжец', '1997'],
      ['Соник в кино', undefined]
    ]
  )
  assert.equal(facts, 'Подала в суд: на Disney')
  const plain = 'Actor.\n\n🎸Хобби🎸: гитара'
  assert.deepEqual(parseBiography(plain), {
    about: 'Actor.\nХобби🎸: гитара',
    awards: [],
    projects: [],
    facts: ''
  })
})

test('bytesOf', () => {
  assert.equal(bytesOf('1.5 GiB'), 1.5 * 1024 ** 3)
  assert.equal(bytesOf(' 700 MiB'), 700 * 1024 ** 2)
  assert.equal(bytesOf('12 Bytes'), 12)
  assert.equal(bytesOf('?'), 0)
})

test('dubsOf', () => {
  const site = 'https://kodik.test'
  const video = (number, dubbing, views, iframe_url = `//kodik.test/season/1/a?e=${number}`) => ({
    number,
    iframe_url,
    views,
    data: { dubbing }
  })
  const videos = [
    video('1', 'Субтитры Crunchyroll', 900),
    video('1', 'Озвучка AniDUB', 5),
    video('1', 'Озвучка AniLibria', 70),
    video('1', 'Озвучка AniLibria', 1),
    video('1', 'Озвучка Alloha', 999, 'https://other.test/?e=1'),
    video('2', 'Озвучка SHIZA', 80)
  ]
  assert.deepEqual(
    dubsOf(videos, 1, site).map((d) => [d.team, d.subtitles, d.views]),
    [
      ['AniLibria', false, 70],
      ['AniDUB', false, 5],
      ['Crunchyroll', true, 900]
    ]
  )
  assert.equal(dubsOf(videos, 2, site)[0].page, 'https://kodik.test/season/1/a?e=2')
  assert.deepEqual(dubsOf(videos, 3, site), [])
})

test('Kodik: от страницы до видео', () => {
  const html = `<script type="text/javascript" src="/assets/js/app.player_single.1f.js"></script>
    var urlParams = '{"d":"k.test","d_sign":"s:1","ref":""}';
    vInfo.type = 'seria'; vInfo.hash = 'abc'; vInfo.id = '42';`
  assert.deepEqual(parsePlayer(html), {
    script: '/assets/js/app.player_single.1f.js',
    form: { d: 'k.test', d_sign: 's:1', ref: '', type: 'seria', hash: 'abc', id: '42' }
  })
  assert.throws(() => parsePlayer('<html>заглушка</html>'))
  assert.equal(linksPath('$.ajax({type:"POST",url:atob("L2Z0b3I=")})'), '/ftor')

  const hide = (link, by) =>
    btoa(link).replace(/[a-z]/gi, (letter) => {
      const first = letter <= 'Z' ? 65 : 97
      return String.fromCharCode(((letter.charCodeAt(0) - first + by) % 26) + first)
    })
  for (const by of [0, 8, 25]) {
    const links = {
      360: [{ src: hide('//cdn.test/s/360.mp4:hls:manifest.m3u8', by) }],
      720: [{ src: hide('//cdn.test/s/720.mp4:hls:manifest.m3u8', by) }]
    }
    assert.equal(bestStream(links), 'https://cdn.test/s/720.mp4:hls:manifest.m3u8')
    assert.match(bestStream({ ...links, 1080: [{ src: '???' }] }), /720/)
  }
  const both = { 480: [{ src: btoa('//cdn.test/480') }], 720: [{ src: btoa('//cdn.test/720') }] }
  assert.equal(bestStream(both, 480), 'https://cdn.test/480')
  assert.throws(() => bestStream({}))
})

test('озвучка ложится на видео с вырезанными и вставленными кусками', async () => {
  let seed = 7
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  const noise = (seconds) => {
    const samples = new Int16Array(seconds * RATE)
    for (let i = 0; i < samples.length; i += RATE / 10) {
      const volume = random() ** 3 * 12000
      for (let j = i; j < i + RATE / 10; j++) samples[j] = (random() - 0.5) * volume
    }
    return samples
  }
  const at = (samples, from, to) => samples.slice(from * RATE, to * RATE)
  const join = (...parts) => Int16Array.from(parts.flatMap((part) => [...part]))
  const video = noise(600)
  const listen = async (from, length) => soundOf(at(video, from, from + length))
  const fit = (dub) => align(600, soundOf(dub), listen)
  const near = (a, b, by) => assert.ok(Math.abs(a - b) < by, `${a} вместо ${b}`)

  const same = await fit(video)
  assert.deepEqual(same, [{ from: 0, to: 600, dubFrom: 0, dubTo: 600 }])

  const [start] = await fit(at(video, 5, 600))
  near(start.from, 5, 0.05)
  near(start.dubFrom, 0, 0.05)

  const pieces = await fit(
    join(at(video, 0, 200), at(video, 220, 400), noise(10), at(video, 400, 600))
  )
  assert.equal(pieces.length, 3)
  const [first, second, third] = pieces
  near(first.to, 200, 3)
  near(second.from, 220, 3)
  near(second.dubFrom - second.from, -20, 0.05)
  near(second.to, 400, 3)
  near(third.dubFrom - third.from, -10, 0.05)

  assert.equal(await fit(noise(600)), null)
})

test('скачанное: сэмпл не подменяет фильм, а допы сериала не считаются серией', () => {
  const film = { id: 1, type: 'movie', title: 'Фильм', poster: null }
  const show = { id: 1, type: 'tv', title: 'Сериал', poster: null }
  const files = [{ file: { length: 900 } }, { file: { length: 5 } }]
  assert.deepEqual(
    files.map((f) => isMain(film, f, files)),
    [true, false]
  )
  const episodes = [1, 2].map((episode) => ({
    file: { length: episode },
    episode: { season: 1, episode }
  }))
  assert.deepEqual(
    [...episodes, files[0]].map((f, _, all) => isMain(show, f, all)),
    [true, true, false]
  )
})

test('скачанное: серии собираются в сериал, новое впереди', () => {
  const film = { id: 1, type: 'movie', title: 'Фильм', poster: null }
  const show = { id: 1, type: 'tv', title: 'Сериал', poster: null }
  const titles = downloadedTitles([
    { item: show, episode: { season: 1, episode: 1 }, file: '/1', savedAt: 1, main: true },
    { item: film, file: '/2', savedAt: 2, main: true },
    { item: show, episode: { season: 1, episode: 2 }, file: '/3', savedAt: 3, main: true },
    { item: show, episode: { season: 1, episode: 2 }, file: '/4', savedAt: 4, main: true },
    { item: { ...film, id: 2 }, file: '/sample', savedAt: 5, main: false }
  ])
  assert.deepEqual(
    titles.map(({ item, episodes, files }) => [item, episodes, files.map((d) => d.file)]),
    [
      [show, 2, ['/1', '/3', '/4']],
      [film, 0, ['/2']]
    ]
  )
})

test('сохранённый файл: другая озвучка — другое видео', () => {
  const file = { id: 1, path: 'a.mkv', length: 1, audio: [{ id: 2, path: 'a.mka', label: 'Dub' }] }
  const plain = mixOf(file, { intros: true })
  assert.ok(sameMix(plain, {}))
  assert.ok(sameMix(mixOf(file, { audio: 'Нет в этом файле' }), plain))
  assert.ok(!sameMix(mixOf(file, { audio: 'Dub' }), plain))
  assert.deepEqual(mixOf(file, { audio: 'Dub', over: 'Kodik' }), {
    over: 'Kodik',
    audio: undefined,
    subtitles: undefined
  })
})
