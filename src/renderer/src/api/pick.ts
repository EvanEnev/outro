import { movieCard, tvCard, type Page } from '@renderer/api/cards'
import tmdb from '@renderer/api/tmdb'
import type { CardItem } from '@renderer/components/home/Top'
import { filtersFor, fits, type Answers, type Filter } from '@renderer/lib/pick'
import { cardKey } from '@renderer/lib/watch'
import type { Config } from '../../../shared/config'

type Language = Config['contentLanguage']

const complete = (r: { overview: string; poster_path?: string }): boolean =>
  Boolean(r.overview && r.poster_path)

async function find(
  kind: CardItem['type'],
  { from, to, ...filter }: Filter,
  page: number,
  language: Language
): Promise<Page & { total: number }> {
  if (kind === 'movie') {
    const res = await tmdb.discover.movie({
      ...filter,
      page,
      language,
      'primary_release_date.gte': from,
      'primary_release_date.lte': to
    })
    const items = res.results.filter(complete).map(movieCard)
    return { items, totalPages: res.total_pages, total: res.total_results }
  }
  const res = await tmdb.discover.tvShow({
    ...filter,
    page,
    language,
    'first_air_date.gte': from,
    'first_air_date.lte': to
  })
  const items = res.results.filter(complete).map(tvCard)
  return { items, totalPages: res.total_pages, total: res.total_results }
}

const searches = (answers: Answers): [CardItem['type'], Filter][] =>
  Object.entries(filtersFor(answers)) as [CardItem['type'], Filter][]

export async function countTitles(answers: Answers, language: Language): Promise<number> {
  const found = await Promise.all(searches(answers).map(([k, f]) => find(k, f, 1, language)))
  return found.reduce((sum, { total }) => sum + total, 0)
}

const shuffle = <T>(list: T[]): T[] =>
  list
    .map((value) => ({ value, at: Math.random() }))
    .sort((a, b) => a.at - b.at)
    .map(({ value }) => value)

const PART = 3

export async function getDeck(answers: Answers, part: number, language: Language): Promise<Page> {
  const pages = Array.from({ length: PART }, (_, i) => (part - 1) * PART + i + 1)
  const found = await Promise.all(
    searches(answers).flatMap(([k, f]) => pages.map((page) => find(k, f, page, language)))
  )
  return {
    items: shuffle(found.flatMap(({ items }) => items)),
    totalPages: Math.ceil(Math.max(...found.map(({ totalPages }) => totalPages)) / PART)
  }
}

async function recommended(
  { type, id }: CardItem,
  filter: Filter,
  language: Language
): Promise<CardItem[]> {
  if (type === 'movie') {
    const { results } = await tmdb.movies.recommendations(id, { language })
    return results.filter((r) => complete(r) && fits(filter, r)).map(movieCard)
  }
  const { results } = await tmdb.tvShows.recommendations(id, { language })
  return results.filter((r) => complete(r) && fits(filter, r)).map(tvCard)
}

export async function getSimilar(
  item: CardItem,
  answers: Answers,
  language: Language
): Promise<CardItem[]> {
  const filter = filtersFor(answers)[item.type]
  return filter ? (await recommended(item, filter, language)).slice(0, 5) : []
}

const SOURCES = 12

export async function getMix(library: CardItem[], part: number, language: Language): Promise<Page> {
  const parts = Math.ceil(library.length / SOURCES)
  if (part > parts) {
    const deck = await getDeck({}, part - parts, language)
    return { ...deck, totalPages: deck.totalPages + parts }
  }

  const filters = filtersFor({})
  const lists = await Promise.allSettled(
    shuffle(library)
      .slice(0, SOURCES)
      .map((item) => recommended(item, filters[item.type]!, language))
  )
  const failed = lists.find((l) => l.status === 'rejected')
  if (failed && lists.every((l) => l.status === 'rejected')) throw failed.reason

  const advised = new Map<string, { item: CardItem; times: number }>()
  for (const item of shuffle(lists.flatMap((l) => (l.status === 'fulfilled' ? l.value : [])))) {
    const times = (advised.get(cardKey(item))?.times ?? 0) + 1
    advised.set(cardKey(item), { item, times })
  }
  const items = [...advised.values()].sort((a, b) => b.times - a.times).map(({ item }) => item)
  return { items, totalPages: parts + 1 }
}
