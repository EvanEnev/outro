import type { CardItem } from '@renderer/components/home/Top'
import { useAnime } from '@renderer/hooks/useShikimori'
import { animeByDate } from '@renderer/lib/shikimori'
import { uniqueTitles } from '@renderer/lib/torrents'
import type { ContentDetails } from '@renderer/pages/Details'

export function useSearchTitles(
  data: ContentDetails,
  type: CardItem['type'],
  season: number | undefined,
  enabled: boolean
): string[] | undefined {
  const { data: anime = [], isLoading } = useAnime(data, enabled)
  if (isLoading) return undefined

  const start = data.seasons.find((s) => s.number === season)?.start
  return uniqueTitles([
    animeByDate(anime, type, data.releaseDate)?.name,
    ...data.searchTitles,
    animeByDate(anime, type, start)?.name
  ])
}
