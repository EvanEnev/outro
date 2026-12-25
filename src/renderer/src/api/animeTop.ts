import { movieCard, tvCard, type Page } from '@renderer/api/cards'
import { getRanked, RANKED_PAGE, type RankedAnime } from '@renderer/api/shikimori'
import tmdb from '@renderer/api/tmdb'
import type { CardItem } from '@renderer/components/home/Top'
import { period, SEASONS } from '@renderer/lib/shikimori'
import { cardKey } from '@renderer/lib/watch'
import { findCard } from '@renderer/store/shikimoriSync'
import type { AnimeIds } from '../../../shared/anime'
import type { Config } from '../../../shared/config'

export async function getCard(
  { type, id }: AnimeIds[number],
  language: Config['contentLanguage']
): Promise<CardItem> {
  if (type === 'movie') {
    const res = await tmdb.movies.details(id, undefined, language)
    return movieCard({ ...res, genre_ids: res.genres.map((g) => g.id) })
  }
  const res = await tmdb.tvShows.details(id, undefined, language)
  return tvCard({ ...res, genre_ids: res.genres.map((g) => g.id) })
}

const TOPS = {
  mal: { order: 'ranked' },
  'mal-popular': { order: 'popularity' },
  airing: { order: 'ranked', status: 'ongoing' },
  soon: { order: 'popularity', status: 'anons' },
  shiki: { order: 'ranked_shiki', score: 1 }
}
export type AnimeTop = keyof typeof TOPS
export const ANIME_TOPS = Object.keys(TOPS) as AnimeTop[]

export interface TopFilters {
  type?: CardItem['type']
  genre?: string
  season?: (typeof SEASONS)[number]
  year?: string
}

export async function getAnimeTop(
  top: AnimeTop,
  filters: TopFilters,
  page: number,
  language: Config['contentLanguage']
): Promise<Page> {
  const { type, genre, season, year } = filters
  const [found, ids] = await Promise.all([
    getRanked({
      ...TOPS[top],
      page,
      genre,
      kind: type && (type === 'movie' ? 'movie' : '!movie,!music,!cm,!pv'),
      season: period(season, year)
    }),
    window.api.animeIds()
  ])
  const place = (a: RankedAnime): AnimeIds[number] | undefined =>
    ids[a.id] ??
    (a.kind === 'movie'
      ? undefined
      : a.continues.map((id) => ids[id]).find((i) => i?.type === 'tv'))
  const keys = found.map((a) => cardKey(place(a) ?? { type: 'tv', id: -a.id }))
  const anime = found.filter((_, i) => keys.indexOf(keys[i]) === i)
  const dated = year || season || top === 'airing' || top === 'soon'

  const load = async (a: RankedAnime): Promise<CardItem | null> => {
    const known = place(a)
    if (!known && a.kind === 'ona') return null
    const card = await (known ? getCard(known, language) : findCard(a))
    if (!card) return null
    const translated = !/[\u3040-\u9fff]/.test(card.title)
    const title = translated ? card.title : (language === 'ru-RU' && a.russian) || a.name
    return { ...card, title, ...(dated && { subtitle: a.start?.slice(0, 4) }) }
  }
  const cards = await Promise.allSettled(anime.map(load))
  const failed = cards.find((c) => c.status === 'rejected')
  if (failed && !cards.some((c) => c.status === 'fulfilled')) throw failed.reason

  const items = cards
    .flatMap((c) => (c.status === 'fulfilled' && c.value ? [c.value] : []))
    .filter((c) => !type || c.type === type)
    .filter((c) => top !== 'airing' || c.anime)
  return { items, totalPages: found.length < RANKED_PAGE ? page : page + 1 }
}
