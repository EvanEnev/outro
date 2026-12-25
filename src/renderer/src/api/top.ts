import { CardItem } from '@renderer/components/home/Top'
import tmdb from '@renderer/api/tmdb'
import { movieCard, tvCard } from '@renderer/api/cards'

export async function getTopMovies(contentLanguage): Promise<CardItem[]> {
  const res = await tmdb.trending.trending('movie', 'week', { language: contentLanguage })
  return res.results.map(movieCard)
}

export async function getTopTv(contentLanguage): Promise<CardItem[]> {
  const res = await tmdb.trending.trending('tv', 'week', { language: contentLanguage })
  return res.results.map(tvCard)
}
