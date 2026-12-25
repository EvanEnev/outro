import { CardItem } from '@renderer/components/home/Top'
import { imageUrl } from '@renderer/api/images'

export const ANIMATION = 16

const isAnime = (r: { original_language?: string; genre_ids?: number[] }): boolean =>
  r.original_language === 'ja' && !!r.genre_ids?.includes(ANIMATION)

export interface Page<T = CardItem> {
  items: T[]
  totalPages: number
}

export const movieCard = (m: {
  id: number
  title: string
  poster_path?: string
  release_date?: string
  original_language?: string
  genre_ids?: number[]
}): CardItem => ({
  id: m.id,
  type: 'movie',
  title: m.title,
  subtitle: m.release_date?.slice(0, 4),
  poster: imageUrl(m.poster_path ?? null),
  anime: isAnime(m)
})

export const tvCard = (s: {
  id: number
  name: string
  poster_path?: string
  first_air_date?: string
  original_language?: string
  genre_ids?: number[]
}): CardItem => ({
  id: s.id,
  type: 'tv',
  title: s.name,
  subtitle: s.first_air_date?.slice(0, 4),
  poster: imageUrl(s.poster_path ?? null),
  anime: isAnime(s)
})
