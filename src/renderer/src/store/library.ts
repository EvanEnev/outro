import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { z } from 'zod'
import type { CardItem } from '@renderer/components/home/Top'
import type { Prefer } from '@renderer/lib/releases'
import type { Voices } from '@renderer/lib/torrents'
import {
  cardKey,
  entryKey,
  isWatched,
  mergeHistory,
  watchDates,
  withProgress,
  withWatched,
  type EpisodeRef,
  type History,
  type Ratings,
  type WatchEntry
} from '@renderer/lib/watch'
import { files } from '@renderer/store/files'
import type { Tracks } from '../../../shared/player'

interface Library {
  favorites: CardItem[]
  history: History
  torrents: Record<string, string>
  prefer: Prefer
  voices: Record<string, Voices>
  ratings: Ratings
}

const empty: Library = {
  favorites: [],
  history: {},
  torrents: {},
  prefer: {},
  voices: {},
  ratings: {}
}

export const useLibrary = create<Library>()(
  persist((): Library => empty, {
    name: 'library',
    storage: createJSONStorage(() => files)
  })
)

export function toggleFavorite(item: CardItem): void {
  useLibrary.setState(({ favorites }) => {
    const rest = favorites.filter((f) => cardKey(f) !== cardKey(item))
    return { favorites: rest.length < favorites.length ? rest : [item, ...favorites] }
  })
}

export function addFavorite(item: CardItem): void {
  useLibrary.setState(({ favorites }) =>
    favorites.some((f) => cardKey(f) === cardKey(item)) ? {} : { favorites: [...favorites, item] }
  )
}

export function saveEntry(entry: Omit<WatchEntry, 'updatedAt' | 'watched'>): void {
  const key = entryKey(entry.item, entry.episode)
  useLibrary.setState(({ history }) => {
    const watched = history[key] && watchDates(history[key])
    return { history: { ...history, [key]: { ...entry, watched, updatedAt: Date.now() } } }
  })
}

export function setProgress(
  key: string,
  position: number,
  duration: number,
  tracks?: Tracks
): void {
  useLibrary.setState(({ history }) => {
    if (!history[key]) return {}
    const entry = withProgress(history[key], position, duration, Date.now())
    return { history: { ...history, [key]: tracks ? { ...entry, tracks } : entry } }
  })
}

export const seasonKey = (item: CardItem, season?: number): string => `${cardKey(item)}-s${season}`

export function setTorrent(item: CardItem, hash: string, season?: number): void {
  useLibrary.setState(({ torrents }) => ({
    torrents: { ...torrents, [cardKey(item)]: hash, [seasonKey(item, season)]: hash }
  }))
}

export function setPrefer(patch: Prefer): void {
  useLibrary.setState(({ prefer }) => ({ prefer: { ...prefer, ...patch } }))
}

export function setVoices(item: CardItem, patch: Voices): void {
  const key = cardKey(item)
  useLibrary.setState(({ voices }) => ({
    voices: { ...voices, [key]: { ...voices[key], ...patch } }
  }))
}

export function setRating(key: string, rating: number | null): void {
  useLibrary.setState(({ ratings }) => {
    const next = { ...ratings }
    if (rating) next[key] = rating
    else delete next[key]
    return { ratings: next }
  })
}

/** A rating from another service; the one given here stays, unless it came from there as `last` */
export function addRating(item: CardItem, rating: number, last?: number): void {
  const key = cardKey(item)
  const own = useLibrary.getState().ratings[key]
  if (own === undefined || own === last) setRating(key, rating)
}

/** Entries with a source from the map get the new one */
export function moveSources(moved: Map<string, string>): void {
  useLibrary.setState(({ history }) => ({
    history: Object.fromEntries(
      Object.entries(history).map(([key, e]) => [
        key,
        { ...e, source: moved.get(e.source) ?? e.source }
      ])
    )
  }))
}

export function forgetTorrent(hash: string): void {
  useLibrary.setState(({ torrents, history }) => ({
    torrents: Object.fromEntries(Object.entries(torrents).filter(([, h]) => h !== hash)),
    history: Object.fromEntries(
      Object.entries(history).map(([key, e]) => [
        key,
        e.source.includes(`link=${hash}`) ? { ...e, source: '' } : e
      ])
    )
  }))
}

export function setWatched(item: CardItem, watched: boolean, episode?: EpisodeRef): void {
  const key = entryKey(item, episode)
  useLibrary.setState(({ history }) => {
    const own = history[key]
    const { source = '', duration: known } = own ?? {}
    const duration = watched ? known || 1 : 0
    const position = duration
    const dates = watched ? ((own && watchDates(own)) ?? []) : undefined
    const entry = { item, episode, source, position, duration, watched: dates }
    return { history: { ...history, [key]: { ...entry, updatedAt: Date.now() } } }
  })
}

export function addWatched(film: CardItem, dates: number[], at: number): void {
  const key = entryKey(film)
  useLibrary.setState(({ history }) => ({
    history: { ...history, [key]: withWatched(film, history[key], dates, at) }
  }))
}

export function setWatchedAll(
  item: CardItem,
  watched: boolean,
  episodes: (EpisodeRef | undefined)[],
  { updatedAt = Date.now(), done = true } = {}
): void {
  useLibrary.setState((s) => {
    const history = { ...s.history }
    for (const episode of episodes) {
      const key = entryKey(item, episode)
      const own = history[key]
      const marked = own !== undefined && isWatched(own)
      if (watched && !marked) {
        const duration = own?.duration || 1
        const source = own?.source ?? ''
        const entry = { item, episode, source, position: duration, duration, watched: [] }
        history[key] = { ...entry, updatedAt, done }
      } else if (!watched && marked) delete history[key]
    }
    return { history }
  })
}

export function forget(item: CardItem): void {
  useLibrary.setState(({ history }) => ({
    history: Object.fromEntries(
      Object.entries(history).map(([key, e]) => [
        key,
        cardKey(e.item) === cardKey(item) ? { ...e, done: true } : e
      ])
    )
  }))
}

const cardSchema = z.object({
  id: z.number(),
  type: z.enum(['movie', 'tv']),
  title: z.string(),
  subtitle: z.string().optional(),
  poster: z.string().nullable(),
  anime: z.boolean().optional()
})

const backupSchema = z.object({
  favorites: z.array(cardSchema),
  history: z.array(
    z.object({
      item: cardSchema,
      episode: z.object({ season: z.number(), episode: z.number() }).optional(),
      position: z.number(),
      duration: z.number(),
      updatedAt: z.number(),
      watched: z.array(z.number()).optional(),
      done: z.boolean().optional()
    })
  ),
  ratings: z.record(z.string(), z.number().int().min(1).max(10)).default({})
})

export function exportLibrary(): string {
  const { favorites, history, ratings } = useLibrary.getState()
  const backup = { favorites, history: Object.values(history), ratings }
  return JSON.stringify(backupSchema.parse(backup), null, 2)
}

export function importLibrary(json: string): void {
  const backup = backupSchema.parse(JSON.parse(json))
  useLibrary.setState(({ favorites, history, ratings }) => {
    const own = new Set(favorites.map(cardKey))
    return {
      favorites: [...favorites, ...backup.favorites.filter((f) => !own.has(cardKey(f)))],
      history: mergeHistory(history, backup.history),
      ratings: { ...backup.ratings, ...ratings }
    }
  })
}
