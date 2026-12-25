import { useQuery, type FetchQueryOptions, type UseQueryResult } from '@tanstack/react-query'
import { findAnime, getMe, getRate, type Me } from '@renderer/api/shikimori'
import type { Anime, Rate } from '@renderer/lib/shikimori'
import type { ContentDetails } from '@renderer/pages/Details'

export const meQuery: FetchQueryOptions<Me | null> = {
  queryKey: ['shikimori', 'me'],
  queryFn: getMe,
  staleTime: Infinity
}

type Titles = Pick<ContentDetails, 'japanese' | 'searchTitles'>

export const animeQuery = ({ japanese, searchTitles }: Titles): FetchQueryOptions<Anime[]> => ({
  queryKey: ['shikimori', 'anime', japanese],
  queryFn: () => findAnime(japanese!, searchTitles[0]),
  retry: 1,
  staleTime: 60 * 60 * 1000
})

export const useMe = (): UseQueryResult<Me | null, Error> => useQuery(meQuery)

export const useAnime = (data: Titles, enabled: boolean): UseQueryResult<Anime[], Error> =>
  useQuery({ ...animeQuery(data), enabled: enabled && data.japanese !== null })

export const useRate = (userId: number, animeId: number): UseQueryResult<Rate | null, Error> =>
  useQuery({
    queryKey: ['shikimori', 'rate', animeId],
    queryFn: () => getRate(userId, animeId)
  })
