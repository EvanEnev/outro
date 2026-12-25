import tmdb from '@renderer/api/tmdb'
import { movieCard, tvCard, type Page } from '@renderer/api/cards'
import type { CardItem } from '@renderer/components/home/Top'
import type { Config } from '../../../shared/config'

export async function search(
  type: CardItem['type'],
  query: string,
  page: number,
  language: Config['contentLanguage'],
  year?: number
): Promise<Page> {
  if (type === 'tv') {
    const res = await tmdb.search.tvShows({
      query,
      page,
      language,
      first_air_date_year: year
    })
    return { items: res.results.map(tvCard), totalPages: res.total_pages }
  }
  const res = await tmdb.search.movies({
    query,
    page,
    language,
    primary_release_year: year
  })
  return { items: res.results.map(movieCard), totalPages: res.total_pages }
}
