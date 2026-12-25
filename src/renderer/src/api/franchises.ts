import { movieCard, type Page } from '@renderer/api/cards'
import { imageUrl } from '@renderer/api/images'
import tmdb from '@renderer/api/tmdb'
import type { CardItem } from '@renderer/components/home/Top'
import { franchiseTitle } from '@renderer/lib/collections'
import type { Config } from '../../../shared/config'

export interface Franchise {
  type: 'franchise'
  id: number
  title: string
  image: string | null
}

const toFranchise = (c: {
  id: number
  name: string
  backdrop_path: string | null
  poster_path: string | null
}): Franchise => ({
  type: 'franchise',
  id: c.id,
  title: franchiseTitle(c.name),
  image: imageUrl(c.backdrop_path ?? c.poster_path, 'w780')
})
export async function getFranchises(
  page: number,
  language: Config['contentLanguage']
): Promise<Page<Franchise>> {
  const res = await tmdb.discover.movie({ page, sort_by: 'vote_count.desc' })
  const movies = await Promise.all(
    res.results.map(({ id }) => tmdb.movies.details(id, undefined, language))
  )
  const items = movies.flatMap((m) =>
    m.belongs_to_collection ? [toFranchise(m.belongs_to_collection)] : []
  )
  return { items, totalPages: res.total_pages }
}

export async function searchFranchises(
  query: string,
  page: number,
  language: Config['contentLanguage']
): Promise<Page<Franchise>> {
  const options = { query, page, language }
  const res = await tmdb.search.collections(options)
  return { items: res.results.map(toFranchise), totalPages: res.total_pages }
}

export async function getFranchise(
  id: number,
  language: Config['contentLanguage']
): Promise<{ title: string; movies: CardItem[] }> {
  const { name, parts } = await tmdb.collections.details(id, { language })
  const date = (m: { release_date?: string }): string => m.release_date || '9999'
  return {
    title: franchiseTitle(name),
    movies: parts.toSorted((a, b) => date(a).localeCompare(date(b))).map(movieCard)
  }
}
