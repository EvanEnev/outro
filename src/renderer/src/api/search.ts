import tmdb from '@renderer/api/tmdb'
import { movieCard, tvCard, type Page } from '@renderer/api/cards'
import { imageUrl } from '@renderer/api/images'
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

export interface FoundPerson {
  id: number
  name: string
  photo: string | null
  knownFor: string[]
}

const FOUND = 12

export async function searchPeople(
  query: string,
  language: Config['contentLanguage']
): Promise<FoundPerson[]> {
  const { results } = await tmdb.search.people({ query, language })
  return results
    .filter((p) => p.profile_path)
    .slice(0, FOUND)
    .map((p) => ({
      id: p.id,
      name: p.name,
      photo: imageUrl(p.profile_path, 'w300_and_h300_face'),
      knownFor: (p.known_for as { title?: string; name?: string }[])
        .map((work) => work.title ?? work.name ?? '')
        .filter(Boolean)
        .slice(0, 2)
    }))
}

export interface Studio {
  id: number
  name: string
  country: string
}

export async function searchStudios(query: string): Promise<Studio[]> {
  const { results } = await tmdb.search.companies({ query })
  return results
    .filter((c) => c.logo_path)
    .slice(0, FOUND)
    .map((c) => ({ id: c.id, name: c.name, country: c.origin_country }))
}
