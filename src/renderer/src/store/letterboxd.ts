import type { UseQueryOptions } from '@tanstack/react-query'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { getTv } from '@renderer/api/details'
import { search } from '@renderer/api/search'
import type { CardItem } from '@renderer/components/home/Top'
import {
  feedFilms,
  letterboxdFilms,
  letterboxdUser,
  sameTitle,
  unzip,
  type LetterboxdFilm
} from '@renderer/lib/letterboxd'
import { airedEpisodes, cardKey } from '@renderer/lib/watch'
import { files } from '@renderer/store/files'
import { addFavorite, addRating, addWatched, setWatchedAll } from '@renderer/store/library'
import { useSettings } from '@renderer/store/settings'
import { LETTERBOXD_URL } from '../../../shared/letterboxd'

interface Import {
  step?: 'running' | 'done' | 'bad-file' | 'failed'
  done: number
  total: number
  missing: string[]
}

export const useImport = create<Import>()(() => ({ done: 0, total: 0, missing: [] }))

export const useFeed = create<{ user: string; last: number }>()(
  persist(() => ({ user: '', last: 0 }), {
    name: 'letterboxd',
    storage: createJSONStorage(() => files)
  })
)

export function setFeedUser(user: string): void {
  useFeed.setState((s) => (s.user === user ? s : { user, last: 0 }))
}

const BATCH = 5

async function findTitle({ name, year }: LetterboxdFilm): Promise<CardItem | undefined> {
  const { contentLanguage } = useSettings.getState()
  const own = new Map<string, CardItem>()
  const find = async (type: CardItem['type'], released?: number): Promise<CardItem[]> => {
    const [english, local] = await Promise.all([
      search(type, name, 1, 'en-US', released),
      search(type, name, 1, contentLanguage, released)
    ])
    local.items.forEach((item) => own.set(cardKey(item), item))
    return english.items
  }
  const same = (item: CardItem): boolean => sameTitle(item.title, name)

  const films = await find('movie', year)
  let title = films.find(same)
  if (!title) {
    const [shows, others] = await Promise.all([find('tv', year), find('movie')])
    title =
      shows.find(same) ??
      others.find((item) => same(item) && Math.abs(Number(item.subtitle) - year) === 1) ??
      films.find((item) => sameTitle(item.title.split(':')[0], name))
  }
  return title && (own.get(cardKey(title)) ?? title)
}

/** Whether the settings leave anything to take from this film */
function wanted({ watched, rating }: LetterboxdFilm): boolean {
  const { letterboxdWatched, letterboxdRatings, letterboxdPlanned } = useSettings.getState()
  if (!watched) return letterboxdPlanned
  return letterboxdWatched || (letterboxdRatings && rating !== undefined)
}

async function addFilm(film: LetterboxdFilm): Promise<(() => void) | undefined> {
  const { watched, rating, at } = film
  const { letterboxdWatched, letterboxdRatings } = useSettings.getState()
  const item = await findTitle(film)
  if (!item) return undefined
  if (!watched) return () => addFavorite(item)
  const rate = (): void => {
    if (letterboxdRatings && rating) addRating(item, rating)
  }
  if (!letterboxdWatched) return rate
  if (item.type === 'movie') {
    return () => {
      addWatched(item, watched, at)
      rate()
    }
  }
  const { seasons } = await getTv(item.id, useSettings.getState().contentLanguage)
  return () => {
    setWatchedAll(item, true, airedEpisodes(seasons), { updatedAt: at })
    rate()
  }
}

async function addFilms(
  films: LetterboxdFilm[],
  onBatch: (done: number, missing: string[]) => void
): Promise<void> {
  for (let i = 0; i < films.length; i += BATCH) {
    const batch = films.slice(i, i + BATCH)
    const adds = await Promise.all(batch.map((film) => addFilm(film).catch(() => addFilm(film))))
    adds.forEach((add) => add?.())
    onBatch(
      batch.length,
      batch.filter((_, n) => !adds[n]).map((film) => film.name)
    )
  }
}

export async function importLetterboxd(file: Blob): Promise<void> {
  let films: LetterboxdFilm[]
  let user: string | undefined
  try {
    const files = await unzip(file)
    films = letterboxdFilms(files).filter(wanted)
    user = letterboxdUser(files)
  } catch (error) {
    console.error(error)
    useImport.setState({ step: 'bad-file' })
    return
  }
  useImport.setState({ step: 'running', done: 0, total: films.length, missing: [] })
  try {
    await addFilms(films, (done, missing) =>
      useImport.setState((s) => ({ done: s.done + done, missing: [...s.missing, ...missing] }))
    )
    useImport.setState({ step: 'done' })
    if (user) setFeedUser(user)
  } catch (error) {
    console.error(error)
    useImport.setState({ step: 'failed' })
  }
}

async function checkFeed(user: string): Promise<number | null> {
  const res = await window.api.fetch(`${LETTERBOXD_URL}/${user}/rss/`)
  if (res.status === 404) return null
  if (res.status !== 200) throw new Error(`Letterboxd: лента, HTTP ${res.status}`)
  const { last } = useFeed.getState()
  const fresh = feedFilms(res.body).filter((film) => film.added > last)
  await addFilms(fresh.filter(wanted), (_, missing) => {
    if (missing.length) console.warn('Letterboxd: не нашлись', missing)
  })
  useFeed.setState((s) =>
    s.user === user ? { last: Math.max(last, ...fresh.map((film) => film.added)) } : s
  )
  return fresh.length
}

const HOUR = 60 * 60 * 1000

export const feedQuery = (user: string): UseQueryOptions<number | null> => ({
  queryKey: ['letterboxd', user],
  queryFn: () => checkFeed(user),
  enabled: user !== '',
  staleTime: HOUR,
  refetchInterval: HOUR
})
