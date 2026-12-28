import type { TFunction } from 'i18next'
import type { CardItem } from '@renderer/components/home/Top'
import type { Wanted } from '@renderer/lib/releases'
import type { Mix } from '@renderer/lib/torrents'
import type { Tracks } from '../../../shared/player'

export interface EpisodeRef {
  season: number
  episode: number
}

export interface WatchEntry {
  item: CardItem
  episode?: EpisodeRef
  source: string
  position: number
  duration: number
  updatedAt: number
  watched?: number[]
  done?: boolean
  audio?: string
  subtitles?: string
  tracks?: Tracks
}

export type History = Record<string, WatchEntry>

export const cardKey = (item: { type: string; id: number }): string => `${item.type}-${item.id}`

export const entryKey = (item: CardItem, ep?: EpisodeRef): string =>
  ep ? `${cardKey(item)}-s${ep.season}e${ep.episode}` : cardKey(item)

export function mergeHistory(history: History, entries: Omit<WatchEntry, 'source'>[]): History {
  const merged = { ...history }
  for (const entry of entries) {
    const key = entryKey(entry.item, entry.episode)
    const own = merged[key]
    if (!own || own.updatedAt < entry.updatedAt) {
      merged[key] = { ...entry, source: own?.source ?? '' }
    }
  }
  return merged
}

export const isFinished = (e: WatchEntry): boolean =>
  e.duration > 0 && e.position / e.duration > 0.9

const HALF_DAY = 12 * 60 * 60 * 1000

export const watchDates = (e: WatchEntry): number[] | undefined =>
  e.watched ?? (isFinished(e) ? (e.duration > 1 ? [e.updatedAt] : []) : undefined)

export const isWatched = (e: WatchEntry): boolean => watchDates(e) !== undefined

export const allWatched = (
  history: History,
  item: CardItem,
  episodes: (EpisodeRef | undefined)[]
): boolean =>
  episodes.length > 0 &&
  episodes.every((ref) => {
    const entry = history[entryKey(item, ref)]
    return entry !== undefined && isWatched(entry)
  })

export function withProgress(
  entry: WatchEntry,
  position: number,
  duration: number,
  now: number
): WatchEntry {
  const next = { ...entry, position, duration, updatedAt: now }
  const dates = watchDates(entry)
  if (!isFinished(next) || isFinished(entry)) return { ...next, watched: dates }
  return { ...next, watched: [...(dates ?? []).filter((d) => now - d > HALF_DAY), now] }
}

export interface WatchedTitle {
  item: CardItem
  episodes: number
  at: number
}

const byWatchDate = (a: WatchedTitle, b: WatchedTitle): number =>
  b.at - a.at ||
  (b.item.subtitle ?? '').localeCompare(a.item.subtitle ?? '') ||
  a.item.title.localeCompare(b.item.title)

export function watchedTitles(history: History, elsewhere: WatchedTitle[]): WatchedTitle[] {
  const titles = new Map<string, WatchedTitle>()
  const add = (next: WatchedTitle): void => {
    const key = cardKey(next.item)
    const { episodes = 0, at = 0 } = titles.get(key) ?? {}
    titles.set(key, { ...next, episodes: episodes + next.episodes, at: Math.max(at, next.at) })
  }
  for (const e of Object.values(history)) {
    const dates = watchDates(e)
    if (!dates) continue
    add({ item: e.item, episodes: e.episode ? 1 : 0, at: dates.at(-1) ?? e.updatedAt })
  }
  const own = new Set(titles.keys())
  elsewhere.filter(({ item }) => !own.has(cardKey(item))).forEach(add)
  return [...titles.values()].sort(byWatchDate)
}

const localDay = (at: number): string =>
  new Date(at - new Date(at).getTimezoneOffset() * 60_000).toISOString().slice(0, 10)

export function withWatched(
  item: CardItem,
  own: WatchEntry | undefined,
  dates: number[],
  at: number
): WatchEntry {
  const known = (own && watchDates(own)) ?? []
  const days = new Set(known.map(localDay))
  const watched = [...known, ...dates.filter((d) => !days.has(localDay(d)))].sort((a, b) => a - b)
  if (own?.duration) return { ...own, watched }
  return { item, source: own?.source ?? '', position: 1, duration: 1, updatedAt: at, watched }
}

export type Ratings = Record<string, number>

export function letterboxdCsv(films: CardItem[], history: History, ratings: Ratings): string {
  const rows = films.flatMap((film) => {
    const entry = history[entryKey(film)]
    const dates = (entry && watchDates(entry)) ?? []
    const rating = ratings[cardKey(film)] ?? ''
    if (!dates.length) return [`${film.id},,,${rating}`]
    return dates.map((d, i) => `${film.id},${localDay(d)},${i > 0},${rating}`)
  })
  return ['tmdbID,WatchedDate,Rewatch,Rating10', ...rows].join('\n')
}

const byRecent = (a: WatchEntry, b: WatchEntry): number =>
  b.updatedAt - a.updatedAt ||
  (b.episode?.season ?? 0) - (a.episode?.season ?? 0) ||
  (b.episode?.episode ?? 0) - (a.episode?.episode ?? 0)

export function lastEntry(history: History, item: CardItem): WatchEntry | undefined {
  return Object.values(history)
    .filter((e) => cardKey(e.item) === cardKey(item))
    .sort(byRecent)[0]
}

export function continueWatching(history: History): CardItem[] {
  const titles = new Map<string, WatchEntry>()
  for (const e of Object.values(history).sort(byRecent)) {
    if (!titles.has(cardKey(e.item))) titles.set(cardKey(e.item), e)
  }
  return [...titles.values()]
    .filter((e) => !e.done && (e.episode || !isFinished(e)))
    .map((e) => e.item)
}

export interface Season {
  number: number
  name: string | null
  episodes: number
  aired: number
  first: number
  start: string | null
  source: { season: number; offset: number }
}

const BREAK = 150 * 24 * 60 * 60 * 1000

export function seasonStarts(airDates: (string | null)[]): number[] {
  const time = airDates.map((d) => (d ? Date.parse(d) : NaN))
  return airDates.flatMap((_, i) => (i === 0 || time[i] - time[i - 1] > BREAK ? [i] : []))
}

type TmdbSeason = Pick<Season, 'number' | 'episodes' | 'start'> & { name: string }

export function toSeasons(
  raw: TmdbSeason[],
  last?: EpisodeRef,
  airDates: (string | null)[] = []
): Season[] {
  const lastSeason = raw.find((s) => s.number === last?.season)
  const continuous = !!last && !!lastSeason && last.episode > lastSeason.episodes
  const starts = seasonStarts(airDates)
  let before = 0

  return raw.flatMap((s): Season[] => {
    const special = s.number === 0
    const first = continuous && !special ? before + 1 : 1
    if (!special) before += s.episodes

    let aired = s.episodes
    if (!special && last?.season !== 0) {
      if (!last || s.number > last.season) aired = 0
      else if (s.number === last.season) aired = Math.min(last.episode - first + 1, s.episodes)
    }
    if (special || starts.length < 2) {
      return [{ ...s, aired, first, source: { season: s.number, offset: 0 } }]
    }
    return starts.map((offset, i) => {
      const episodes = (starts[i + 1] ?? airDates.length) - offset
      return {
        number: i + 1,
        name: null,
        episodes,
        aired: Math.max(0, Math.min(aired - offset, episodes)),
        first: 1,
        start: airDates[offset],
        source: { season: s.number, offset }
      }
    })
  })
}

export function absoluteNumber(
  seasons: Season[],
  { season, episode }: EpisodeRef
): number | undefined {
  const current = seasons.find((s) => s.number === season)
  if (!current || season === 0) return undefined
  const before = seasons
    .filter((s) => s.number > 0 && s.number < season)
    .reduce((sum, s) => sum + s.episodes, 0)
  return before + episode - current.first + 1
}

/** Releases count episodes from the start of the season, of the show, or like the app does */
export function wantedEpisode(seasons: Season[], ref: EpisodeRef): Wanted {
  const first = seasons.find((s) => s.number === ref.season)?.first ?? 1
  const absolute = absoluteNumber(seasons, ref)
  const numbers = [ref.episode, ref.episode - first + 1, absolute ?? ref.episode]
  return { season: ref.season, numbers, absolute }
}

export const airedEpisodes = (seasons: Season[]): EpisodeRef[] =>
  seasons
    .filter((s) => s.number > 0)
    .flatMap((s) =>
      Array.from({ length: s.aired }, (_, i) => ({ season: s.number, episode: s.first + i }))
    )

export function episodesAfter(seasons: Season[], ref: EpisodeRef, count: number): EpisodeRef[] {
  const all = airedEpisodes(seasons)
  const at = all.findIndex((e) => e.season === ref.season && e.episode === ref.episode)
  return at < 0 ? [] : all.slice(at + 1, at + 1 + count)
}

/** An episode in the numbers of TMDB, where a season may hold several of the app's */
export function fromTmdb(seasons: Season[], { season, episode }: EpisodeRef): EpisodeRef {
  const own = seasons.findLast((s) => s.source.season === season && s.source.offset < episode)
  return own ? { season: own.number, episode: episode - own.source.offset } : { season, episode }
}

export function lastAired(seasons: Season[]): EpisodeRef | undefined {
  const season = seasons.findLast((s) => s.number > 0 && s.aired > 0)
  return season && { season: season.number, episode: season.first + season.aired - 1 }
}

export function nextEpisode(seasons: Season[], last?: WatchEntry): EpisodeRef | undefined {
  if (last?.episode) {
    const { season, episode } = last.episode
    if (!isFinished(last)) return last.episode
    const current = seasons.find((s) => s.number === season)
    if (current && episode < current.first + current.aired - 1) {
      return { season, episode: episode + 1 }
    }
    const next = seasons.find((s) => s.number > season && s.aired > 0)
    return next ? { season: next.number, episode: next.first } : last.episode
  }
  const first = seasons.find((s) => s.number > 0) ?? seasons[0]
  return first && { season: first.number, episode: 1 }
}

export interface WhatNext {
  last?: WatchEntry
  episode?: EpisodeRef
  entry?: WatchEntry
  resumeAt: number
}

export function whatNext(history: History, item: CardItem, seasons: Season[]): WhatNext {
  const last = lastEntry(history, item)
  const episode = nextEpisode(seasons, last)
  const entry = history[entryKey(item, episode)]
  const resumeAt = entry && !isFinished(entry) ? Math.floor(entry.position) : 0
  return { last, episode, entry, resumeAt }
}

export const formatTime = (seconds: number): string =>
  new Date(seconds * 1000).toISOString().slice(11, 19).replace(/^00:/, '')

export const watchLabel = (t: TFunction, { episode, resumeAt }: WhatNext): string =>
  [
    t(resumeAt ? 'details.continue' : 'details.watch'),
    episode && `S${episode.season}E${episode.episode}`,
    resumeAt ? formatTime(resumeAt) : null
  ]
    .filter(Boolean)
    .join(' ')

export const formatDate = (date: string, language: string): string =>
  new Date(date).toLocaleDateString(language, { dateStyle: 'long', timeZone: 'UTC' })

export const fullYears = (from: string, to: string): number =>
  Number(to.slice(0, 4)) - Number(from.slice(0, 4)) - Number(to.slice(5, 10) < from.slice(5, 10))

export interface Download {
  item: CardItem
  episode?: EpisodeRef
  /** Where it is on the disk */
  file: string
  savedAt: number
  /** Where it came from: the torrent, the number and the path of the file in it */
  hash: string
  id: number
  path: string
  size: number
  mix: Mix
  /** Stands for the movie or the episode, unlike samples and extras */
  main: boolean
}

interface Saved {
  file: { length: number }
  episode?: EpisodeRef
}

/** Samples and extras come with the video they belong to and must not take its place */
export function isMain(item: CardItem, { file, episode }: Saved, all: Saved[]): boolean {
  if (item.type === 'tv' && !episode) return false
  const key = entryKey(item, episode)
  return all.every((o) => entryKey(item, o.episode) !== key || o.file.length <= file.length)
}

export const totalSize = (downloads: Download[]): number =>
  downloads.reduce((sum, d) => sum + d.size, 0)

export interface DownloadedTitle {
  item: CardItem
  episodes: number
  /** Samples and extras come along with the title and are deleted with it */
  files: Download[]
}

export function downloadedTitles(downloads: Download[]): DownloadedTitle[] {
  const titles = new Map<string, { item: CardItem; keys: Set<string> }>()
  for (const { item, episode, main } of downloads.toSorted((a, b) => b.savedAt - a.savedAt)) {
    if (!main) continue
    const own = titles.get(cardKey(item)) ?? { item, keys: new Set() }
    if (episode) own.keys.add(entryKey(item, episode))
    titles.set(cardKey(item), own)
  }
  return [...titles].map(([key, { item, keys }]) => ({
    item,
    episodes: keys.size,
    files: downloads.filter((d) => cardKey(d.item) === key)
  }))
}
