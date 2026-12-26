import type { QueryClient } from '@tanstack/react-query'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { search } from '@renderer/api/search'
import { getAnime, getRates, saveRate } from '@renderer/api/shikimori'
import type { CardItem } from '@renderer/components/home/Top'
import { detailsQuery } from '@renderer/hooks/useDetails'
import { episodesQuery } from '@renderer/hooks/useEpisodes'
import { animeQuery, meQuery } from '@renderer/hooks/useShikimori'
import { repeat } from '@renderer/lib/repeat'
import {
  animeByDate,
  animeParts,
  cardTitles,
  linkEpisodes,
  merge,
  progress,
  scoreToSend,
  seasonOf,
  type Anime,
  type AnimeLink,
  type AnimePart,
  type Rate,
  type Status,
  type Synced
} from '@renderer/lib/shikimori'
import {
  cardKey,
  entryKey,
  isFinished,
  isWatched,
  type EpisodeRef,
  type History,
  type Season,
  type WatchedTitle
} from '@renderer/lib/watch'
import type { ContentDetails } from '@renderer/pages/Details'
import { files } from '@renderer/store/files'
import { addFavorite, seasonKey, setWatchedAll, useLibrary } from '@renderer/store/library'
import { useSettings } from '@renderer/store/settings'

interface SyncState {
  user: number | null
  seen: Record<number, Synced & { item: CardItem | null; score?: number }>
  dirty: Record<string, CardItem>
  finished: Record<number, WatchedTitle | null>
}

export const useSync = create<SyncState>()(
  persist((): SyncState => ({ user: null, seen: {}, dirty: {}, finished: {} }), {
    name: 'shikimori',
    storage: createJSONStorage(() => files)
  })
)

const PARTS = ['shikimoriWatched', 'shikimoriRatings', 'shikimoriPlanned'] as const
const enabled = (): boolean => PARTS.some((part) => useSettings.getState()[part])

let client: QueryClient
let rates = new Map<number, Rate>()
let applying = false

function apply(change: () => void): void {
  applying = true
  try {
    change()
  } finally {
    applying = false
  }
}

function enqueue(items: CardItem[]): void {
  const added = Object.fromEntries(items.map((i) => [cardKey(i), { ...i }]))
  useSync.setState(({ dirty }) => ({ dirty: { ...dirty, ...added } }))
}

function remember(id: number, item: CardItem | null, synced: Synced & { score?: number }): void {
  useSync.setState(({ seen, finished }) => {
    const rest = { ...finished }
    delete rest[id]
    return { seen: { ...seen, [id]: { ...synced, item } }, finished: rest }
  })
}

async function linksOf(item: CardItem, data: ContentDetails, anime: Anime[]): Promise<AnimeLink[]> {
  if (item.type === 'movie') {
    const film = animeByDate(anime, 'movie', data.releaseDate)
    return film ? [{ anime: film, episodes: new Map([[1, undefined]]) }] : []
  }
  const { contentLanguage } = useSettings.getState()
  const seasons: [Season, AnimePart[]][] = []
  for (const season of data.seasons) {
    let parts = animeParts(anime, data.seasons, season)
    const last = parts.at(-1)
    if (last?.anime.episodes && last.offset + last.anime.episodes < season.episodes) {
      const episodes = await client.fetchQuery(episodesQuery(item.id, season, contentLanguage))
      const dates = episodes.map((e) => e.airDate)
      parts = animeParts(anime, data.seasons, season, dates)
    }
    seasons.push([season, parts])
  }
  return linkEpisodes(seasons)
}

export async function animeEpisode(
  item: CardItem,
  episode?: EpisodeRef
): Promise<{ anime: number; number: number } | undefined> {
  const { contentLanguage } = useSettings.getState()
  if (!episode) return undefined
  const data = await client.fetchQuery(detailsQuery(item.type, item.id, contentLanguage))
  if (!data.japanese) return undefined
  const links = await linksOf(item, data, await client.fetchQuery(animeQuery(data)))
  const key = entryKey(item, episode)
  for (const { anime, episodes } of links) {
    const found = [...episodes].find(([, ref]) => entryKey(item, ref) === key)
    if (found) return { anime: anime.id, number: found[0] }
  }
  return undefined
}

function watchedTo(history: History, item: CardItem, { episodes }: AnimeLink, after = 0): number {
  let last = -1
  for (const [number, episode] of episodes) {
    const entry = history[entryKey(item, episode)]
    if (!entry || entry.updatedAt <= after) continue
    if (after ? isFinished(entry) : isWatched(entry)) last = Math.max(last, number)
    else if (entry.source || entry.duration) last = Math.max(last, 0)
  }
  return last
}

async function syncTitle(item: CardItem, userId: number): Promise<void> {
  const { contentLanguage, shikimoriWatched, shikimoriRatings, shikimoriPlanned } =
    useSettings.getState()
  const data = await client.fetchQuery(detailsQuery(item.type, item.id, contentLanguage))
  if (!data.japanese) return
  const links = await linksOf(item, data, await client.fetchQuery(animeQuery(data)))
  const times = links.map((l) => Date.parse(rates.get(l.anime.id)?.updated_at ?? ''))
  const updatedAt = Math.max(0, ...times.filter((time) => time > 0))

  for (const [index, link] of links.entries()) {
    const { anime, episodes } = link
    const rate = rates.get(anime.id) ?? null
    const known = useSync.getState().seen[anime.id]
    const seen = known?.item ? known : undefined
    const measure = (after?: number): number =>
      watchedTo(useLibrary.getState().history, item, link, after)

    const again = rate?.status === 'rewatching' ? measure(Date.parse(rate.updated_at)) : 0
    const { pull, push } = shikimoriWatched
      ? merge(rate, seen, measure(), anime.episodes, again)
      : { pull: null, push: null }
    if (rate && pull) {
      const all = [...episodes]
      const watched = all.filter(([n]) => n <= pull.upTo).map(([, episode]) => episode)
      const rest = all.filter(([n]) => n > pull.upTo).map(([, episode]) => episode)
      const done = rate.status !== 'watching'
      apply(() => {
        setWatchedAll(item, true, watched, { updatedAt, done })
        if (pull.exact) setWatchedAll(item, false, rest)
      })
    }
    const local = measure()
    const favorite = useLibrary.getState().favorites.some((f) => cardKey(f) === cardKey(item))
    const planned = shikimoriPlanned && favorite && index === 0 && !rate && !seen && local < 0
    const next = planned ? { status: 'planned' as const, episodes: 0 } : push
    const { ratings } = useLibrary.getState()
    const season = seasonOf(link)
    const seasonal = season === undefined ? undefined : ratings[seasonKey(item, season)]
    const own = seasonal ?? ratings[cardKey(item)]
    const rivals = seasonal ? links.filter((l) => seasonOf(l) === season) : links
    const theirs = rate?.score ?? 0
    const score =
      shikimoriRatings && (rate || next)
        ? scoreToSend(own, theirs, known?.score, rivals.length === 1)
        : undefined
    const change =
      next || score !== undefined ? { ...next, ...(score !== undefined && { score }) } : null
    const saved = change ? await saveRate(userId, anime.id, rate, change) : rate
    if (saved) rates.set(anime.id, saved)
    if (saved || seen) {
      const agreed = saved && saved.score === (own ?? 0) ? own : known?.score
      remember(anime.id, item, {
        remote: saved ? progress(saved) : seen!.remote,
        local,
        score: agreed
      })
    }
  }
}

export async function findCard(anime: Anime): Promise<CardItem | null> {
  const { contentLanguage } = useSettings.getState()
  const type = anime.kind === 'movie' ? 'movie' : 'tv'
  for (const title of cardTitles(anime)) {
    const { items } = await search(type, title, 1, contentLanguage)
    for (const item of items.filter((i) => i.anime).slice(0, 3)) {
      const data = await client.fetchQuery(detailsQuery(type, item.id, contentLanguage))
      const regular = data.seasons.filter((s) => s.number > 0)
      const dates = type === 'movie' ? [data.releaseDate] : regular.map((s) => s.start)
      if (dates.some((date) => animeByDate([anime], type, date))) return item
    }
  }
  return null
}

async function sync(): Promise<void> {
  const me = enabled() ? await client.fetchQuery(meQuery) : null
  if (!me) return
  rates = new Map((await getRates(me.id)).map((rate) => [rate.target_id, rate]))

  if (useSync.getState().user !== me.id) {
    const { history, favorites } = useLibrary.getState()
    useSync.setState({ user: me.id, seen: {}, dirty: {}, finished: {} })
    enqueue([...Object.values(history).map((e) => e.item), ...favorites])
  }
  enqueue(
    [...rates].flatMap(([id, rate]) => {
      const known = useSync.getState().seen[id]
      return known?.item && known.remote !== progress(rate) ? [known.item] : []
    })
  )

  let failure: unknown
  const tried = new Set<CardItem>()
  const flush = async (): Promise<void> => {
    for (;;) {
      const entries = Object.entries(useSync.getState().dirty)
      const next = entries.find(([, item]) => !tried.has(item))
      if (!next) return
      const [key, item] = next
      tried.add(item)
      try {
        await syncTitle(item, me.id)
      } catch (e) {
        failure = e
        continue
      }
      useSync.setState(({ dirty }) => {
        const { [key]: current, ...rest } = dirty
        return current === item ? { dirty: rest } : {}
      })
    }
  }
  await flush()

  useSync.setState(({ finished }) => ({
    finished: Object.fromEntries(
      Object.entries(finished).filter(([id]) => rates.get(Number(id))?.status === 'completed')
    )
  }))
  const { seen, finished } = useSync.getState()
  const { shikimoriWatched, shikimoriPlanned } = useSettings.getState()
  const statuses: Status[] = ['watching', 'planned', 'completed']
  const order = statuses.filter((status) =>
    status === 'planned' ? shikimoriPlanned : shikimoriWatched
  )
  const fresh = [...rates.values()]
    .filter((r) => order.includes(r.status) && !seen[r.target_id] && !(r.target_id in finished))
    .sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status))
    .map((r) => r.target_id)
  for (let i = 0; i < fresh.length; i += 50) {
    for (const anime of await getAnime(fresh.slice(i, i + 50))) {
      if (useSync.getState().seen[anime.id]) continue
      const rate = rates.get(anime.id)!
      const item = await findCard(anime)
      if (rate.status === 'completed') {
        const episodes = item?.type === 'tv' ? rate.episodes : 0
        const title = item && { item, episodes, at: Date.parse(rate.updated_at) }
        useSync.setState((s) => ({ finished: { ...s.finished, [anime.id]: title } }))
      } else {
        const planned = item !== null && rate.status === 'planned'
        if (planned) apply(() => addFavorite(item))
        remember(anime.id, planned ? item : null, { remote: progress(rate), local: -1 })
        if (item && !planned) enqueue([item])
      }
      await flush()
    }
  }

  void client.invalidateQueries({ queryKey: ['shikimori', 'rate'] })
  if (failure) throw failure
}

const run = repeat('Shikimori', sync)

export function requestSync(item?: CardItem, rate?: Rate): void {
  if (!enabled()) return
  if (rate) rates.set(rate.target_id, rate)
  if (item) enqueue([item])
  void run()
}

export function syncShikimori(queryClient: QueryClient): void {
  client = queryClient
  void run()

  useSettings.subscribe((s, prev) => {
    if (!PARTS.some((part) => s[part] && !prev[part])) return
    // What was agreed while a part was off means nothing now: compare everything afresh
    useSync.setState({ user: null })
    void run()
  })

  useLibrary.subscribe(({ history, favorites }, prev) => {
    if (applying || !enabled()) return
    const state = (h: History, key: string): string =>
      h[key] ? `${isWatched(h[key])} ${isFinished(h[key])}` : ''
    const keys = history === prev.history ? [] : Object.keys({ ...prev.history, ...history })
    const changed = keys
      .filter((key) => state(history, key) !== state(prev.history, key))
      .map((key) => (history[key] ?? prev.history[key]).item)
    const added = favorites.filter((f) => !prev.favorites.includes(f))
    const items = [...changed, ...added].filter((item) => item.anime !== false)
    if (!items.length) return
    enqueue(items)
    void run()
  })
}
