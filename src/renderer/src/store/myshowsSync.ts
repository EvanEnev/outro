import type { QueryClient } from '@tanstack/react-query'
import { tvCard } from '@renderer/api/cards'
import {
  findShow,
  getShow,
  getUserShows,
  getWatchedEpisodes,
  rateShow,
  setEpisode,
  setStatus,
  signIn
} from '@renderer/api/myshows'
import tmdb from '@renderer/api/tmdb'
import type { CardItem } from '@renderer/components/home/Top'
import { detailsQuery } from '@renderer/hooks/useDetails'
import {
  matchEpisodes,
  mergeWatched,
  statusMark,
  toFive,
  type UserShow
} from '@renderer/lib/myshows'
import { repeat } from '@renderer/lib/repeat'
import { scoreToSend } from '@renderer/lib/shikimori'
import { cardKey, entryKey, isWatched, type History } from '@renderer/lib/watch'
import { addFavorite, setWatchedAll, useLibrary } from '@renderer/store/library'
import { useMyShows } from '@renderer/store/myshows'
import { useSettings } from '@renderer/store/settings'

const PARTS = ['myshowsWatched', 'myshowsRatings', 'myshowsPlanned'] as const
const enabled = (): boolean => PARTS.some((part) => useSettings.getState()[part])

let client: QueryClient
let shows = new Map<number, UserShow>()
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
  const added = Object.fromEntries(
    items.filter((i) => i.type === 'tv').map((i) => [cardKey(i), { ...i }])
  )
  useMyShows.setState(({ dirty }) => ({ dirty: { ...dirty, ...added } }))
}

function remember(id: number, item: CardItem | null, watched: number[] = [], score?: number): void {
  const user = shows.get(id)
  useMyShows.setState(({ seen, finished }) => {
    const rest = { ...finished }
    delete rest[id]
    const mark = user ? statusMark(user) : ''
    return { seen: { ...seen, [id]: { item, mark, watched, score } }, finished: rest }
  })
}

const hasHistory = (item: CardItem): boolean =>
  Object.values(useLibrary.getState().history).some((e) => cardKey(e.item) === cardKey(item))

async function syncTitle(item: CardItem): Promise<void> {
  const { contentLanguage, myshowsWatched, myshowsRatings, myshowsPlanned } = useSettings.getState()
  const data = await client.fetchQuery(detailsQuery('tv', item.id, contentLanguage))
  const id = data.imdb ? await findShow(data.imdb) : undefined
  if (id === undefined) return
  const user = shows.get(id)
  const seen = useMyShows.getState().seen[id]
  // Removed on the site: that must not erase the history here
  if (!user && seen?.mark) return

  const refs = matchEpisodes(data.seasons, (await getShow(id))?.episodes ?? [])
  // Always asked again: a stale answer would look like marks removed on the site
  const theirs = myshowsWatched ? await getWatchedEpisodes(id) : []
  if (myshowsWatched && user?.watchedEpisodes && !theirs.length)
    throw new Error('MyShows: отметки не пришли')

  const marked = (history: History): Set<number> =>
    new Set(
      [...refs].flatMap(([episode, ref]) => {
        const entry = history[entryKey(item, ref)]
        return entry && isWatched(entry) ? [episode] : []
      })
    )
  const { history, favorites, ratings } = useLibrary.getState()
  const { pull, drop, push, unpush } = mergeWatched(
    myshowsWatched ? [...refs.keys()] : [],
    marked(history),
    new Set(theirs.map((e) => e.id)),
    new Set(seen?.watched)
  )
  const refsOf = (ids: number[]): ReturnType<typeof refs.get>[] => ids.map((e) => refs.get(e))
  const dates = theirs.map((e) => Date.parse(e.watchDate ?? '')).filter((time) => time > 0)
  apply(() => {
    setWatchedAll(item, true, refsOf(pull), {
      updatedAt: dates.length ? Math.max(...dates) : Date.now(),
      done: user?.watchStatus !== 'watching'
    })
    setWatchedAll(item, false, refsOf(drop))
  })
  const agreed = [...marked(useLibrary.getState().history)]

  const planned = myshowsPlanned && favorites.some((f) => cardKey(f) === cardKey(item))
  let status = user?.watchStatus
  if (push.length && status !== 'watching' && status !== 'finished') {
    status = 'watching'
    await setStatus(id, status)
  } else if (!user && planned && !agreed.length) {
    status = 'later'
    await setStatus(id, status)
  }
  if (!status) return
  for (const episode of push) await setEpisode(episode, true)
  for (const episode of unpush) await setEpisode(episode, false)

  const own = toFive(ratings[cardKey(item)])
  const theirScore = user?.rating ?? 0
  const score = myshowsRatings ? scoreToSend(own, theirScore, seen?.score, false) : undefined
  if (score) await rateShow(id, score)

  // The list was loaded before these changes: without them the next look at the site would miss
  // a mark removed there
  shows.set(id, {
    show: { id },
    watchStatus: status,
    watchedEpisodes: (user?.watchedEpisodes ?? 0) + push.length - unpush.length,
    rating: score || theirScore
  })
  remember(id, item, agreed, score || own === theirScore ? own : seen?.score)
}

async function findCard(id: number): Promise<CardItem | null> {
  const imdb = (await getShow(id))?.imdbId
  if (!imdb) return null
  const { tv_results: found } = await tmdb.find.byExternalId(`tt${String(imdb).padStart(7, '0')}`, {
    external_source: 'imdb_id',
    language: useSettings.getState().contentLanguage
  })
  return found[0] ? tvCard(found[0]) : null
}

async function sync(): Promise<void> {
  if (!useMyShows.getState().token || !enabled()) return
  shows = new Map((await getUserShows()).map((user) => [user.show.id, user]))

  const { seen, finished } = useMyShows.getState()
  enqueue(
    [...shows].flatMap(([id, user]) => {
      const known = seen[id]
      return known?.item && known.mark !== statusMark(user) ? [known.item] : []
    })
  )
  useMyShows.setState({
    finished: Object.fromEntries(
      Object.entries(finished).filter(([id]) => shows.get(Number(id))?.watchStatus === 'finished')
    )
  })

  const { myshowsWatched, myshowsPlanned } = useSettings.getState()
  const fresh = [...shows].filter(
    ([id, { watchStatus }]) =>
      watchStatus !== 'cancelled' &&
      (watchStatus === 'later' ? myshowsPlanned : myshowsWatched) &&
      !seen[id] &&
      !(id in useMyShows.getState().finished)
  )
  let failure: unknown
  const tried = new Set<CardItem>()
  const flush = async (): Promise<void> => {
    for (;;) {
      const entries = Object.entries(useMyShows.getState().dirty)
      const next = entries.find(([, item]) => !tried.has(item))
      if (!next || !useMyShows.getState().token) return
      const [key, item] = next
      tried.add(item)
      try {
        await syncTitle(item)
      } catch (e) {
        failure = e
        continue
      }
      useMyShows.setState(({ dirty }) => {
        const { [key]: current, ...rest } = dirty
        return current === item ? { dirty: rest } : {}
      })
    }
  }
  await flush()

  for (const [id, { watchStatus, watchedEpisodes }] of fresh) {
    if (!useMyShows.getState().token) return
    if (useMyShows.getState().seen[id]) continue
    const item = await findCard(id)
    if (item && hasHistory(item)) enqueue([item])
    else if (watchStatus === 'finished') {
      const title = item && { item, episodes: watchedEpisodes, at: 0 }
      useMyShows.setState((s) => ({ finished: { ...s.finished, [id]: title } }))
    } else if (item && watchedEpisodes) enqueue([item])
    else {
      if (item && watchStatus === 'later') apply(() => addFavorite(item))
      remember(id, item)
    }
    await flush()
  }
  if (failure) throw failure
}

const run = repeat('MyShows', sync)

function startOver(): void {
  const { history, favorites } = useLibrary.getState()
  useMyShows.setState({ seen: {}, dirty: {}, finished: {} })
  enqueue([...Object.values(history).map((e) => e.item), ...favorites])
}

export function requestMyShows(item?: CardItem): void {
  if (!useMyShows.getState().login) return
  if (item) enqueue([item])
  void run()
}

/** False when the login or the password is wrong */
export async function signInMyShows(login: string, password: string): Promise<boolean> {
  const token = await signIn(login, password)
  if (!token) return false
  if (useMyShows.getState().login === login) useMyShows.setState({ token })
  else {
    useMyShows.setState({ login, token })
    startOver()
  }
  void run()
  return true
}

export function syncMyShows(queryClient: QueryClient): void {
  client = queryClient
  void run()

  useSettings.subscribe((s, prev) => {
    if (!useMyShows.getState().login) return
    if (!PARTS.some((part) => s[part] && !prev[part])) return
    startOver()
    void run()
  })

  useLibrary.subscribe(({ history, favorites }, prev) => {
    if (applying || !useMyShows.getState().login) return
    const watched = (h: History, key: string): boolean => h[key] !== undefined && isWatched(h[key])
    const keys = history === prev.history ? [] : Object.keys({ ...prev.history, ...history })
    const changed = keys
      .filter((key) => watched(history, key) !== watched(prev.history, key))
      .map((key) => (history[key] ?? prev.history[key]).item)
    const added = favorites.filter((f) => !prev.favorites.includes(f))
    const items = [...changed, ...added].filter((item) => item.type === 'tv')
    if (!items.length) return
    enqueue(items)
    void run()
  })
}
