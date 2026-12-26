import { ANIME_TOPS, getAnimeTop, type AnimeTop, type TopFilters } from '@renderer/api/animeTop'
import tmdb from '@renderer/api/tmdb'
import { ANIMATION, movieCard, tvCard, type Page } from '@renderer/api/cards'
import { CardItem } from '@renderer/components/home/Top'
import type { Config } from '../../../shared/config'

export const SORTS = ['popular', 'rating', 'new'] as const
export type Sort = (typeof SORTS)[number] | AnimeTop

export const isTop = (sort: Sort): sort is AnimeTop => ANIME_TOPS.some((top) => top === sort)

export interface Filters extends Omit<TopFilters, 'type'> {
  sort: Sort
  anime?: boolean
  studio?: string
  keyword?: string
  network?: string
}

const SORT_BY = { popular: 'popularity.desc', rating: 'vote_average.desc' } as const

const MIN_VOTES = { popular: undefined, rating: 300, new: 10 }

export async function discover(
  type: CardItem['type'] | undefined,
  { genre, year, season, sort, anime, studio, keyword, network }: Filters,
  page: number,
  language: Config['contentLanguage']
): Promise<Page> {
  if (isTop(sort)) return getAnimeTop(sort, { type, genre, year, season }, page, language)

  const everything = studio !== undefined && sort === 'new'
  const common = {
    language,
    page,
    with_genres: [anime && ANIMATION, genre].filter(Boolean).join(',') || undefined,
    with_original_language: anime ? 'ja' : undefined,
    with_companies: studio,
    with_keywords: keyword,
    'vote_count.gte': everything ? undefined : (MIN_VOTES[sort] ?? (anime ? 50 : undefined))
  }
  const released = sort === 'new' && !everything ? new Date().toISOString().slice(0, 10) : undefined

  if (type === 'tv') {
    const res = await tmdb.discover.tvShow({
      ...common,
      with_networks: network,
      sort_by: sort === 'new' ? 'first_air_date.desc' : SORT_BY[sort],
      first_air_date_year: year ? Number(year) : undefined,
      'first_air_date.lte': released
    })
    return { items: res.results.map(tvCard), totalPages: res.total_pages }
  }

  const res = await tmdb.discover.movie({
    ...common,
    sort_by: sort === 'new' ? 'primary_release_date.desc' : SORT_BY[sort],
    primary_release_year: year ? Number(year) : undefined,
    'primary_release_date.lte': released
  })
  return { items: res.results.map(movieCard), totalPages: res.total_pages }
}

export async function getGenres(
  type: CardItem['type'],
  language: Config['contentLanguage']
): Promise<{ id: number; name: string }[]> {
  const res = await (type === 'tv'
    ? tmdb.genres.tvShows({ language })
    : tmdb.genres.movies({ language }))
  return res.genres
}

export const getStudio = async (id: number): Promise<string> =>
  (await tmdb.companies.details(id)).name
