import type { CardItem } from '@renderer/components/home/Top'
import {
  cardKey,
  isFinished,
  lastEntry,
  nextEpisode,
  watchDates,
  type History,
  type Ratings,
  type Season
} from '@renderer/lib/watch'

/** The last aired episode is finished and the next one is not out yet */
export function caughtUp(history: History, item: CardItem, seasons: Season[]): boolean {
  const last = lastEntry(history, item)
  if (!last?.episode || !isFinished(last)) return false
  const next = nextEpisode(seasons, last)
  return next?.season === last.episode.season && next.episode === last.episode.episode
}

/** Another order every day, the same all day long */
export function orderOfDay(items: CardItem[], day: number): CardItem[] {
  const place = ({ id }: CardItem): number =>
    Math.imul(id ^ Math.imul(day, 0x9e3779b1), 0x85ebca6b) >>> 0
  return items.toSorted((a, b) => place(a) - place(b))
}

const LIKED = 6

/** What to look for similar titles to: watched lately and not rated low */
export function lastWatched(history: History, ratings: Ratings): CardItem[] {
  const titles = new Map<string, { item: CardItem; at: number }>()
  for (const entry of Object.values(history)) {
    const at = watchDates(entry)?.at(-1)
    const key = cardKey(entry.item)
    if (!at || (ratings[key] ?? LIKED) < LIKED) continue
    if (at > (titles.get(key)?.at ?? 0)) titles.set(key, { item: entry.item, at })
  }
  return [...titles.values()].sort((a, b) => b.at - a.at).map(({ item }) => item)
}

export interface SimilarRow {
  item: CardItem
  similar: CardItem[]
}

const ROWS = 2
const ENOUGH = 6

/** A sequel gives the same advice as the first part, so it gets no row of its own */
export function similarRows(seeds: SimilarRow[], known: Set<string>): SimilarRow[] {
  const rows: SimilarRow[] = []
  const shown = new Set(known)
  const near = new Set<string>()
  for (const { item, similar } of seeds) {
    if (rows.length === ROWS) break
    if (near.has(cardKey(item))) continue
    const fresh = similar.filter((s) => s.poster && !shown.has(cardKey(s)))
    if (fresh.length < ENOUGH) continue
    rows.push({ item, similar: fresh })
    fresh.forEach((s) => shown.add(cardKey(s)))
    similar.forEach((s) => near.add(cardKey(s)))
  }
  return rows
}
