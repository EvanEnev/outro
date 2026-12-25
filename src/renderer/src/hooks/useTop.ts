import { useQuery, type UseInfiniteQueryResult, type UseQueryResult } from '@tanstack/react-query'
import { getAnimeTop, type AnimeTop } from '@renderer/api/animeTop'
import { getTopMovies, getTopTv } from '@renderer/api/top'
import { CardItem } from '@renderer/components/home/Top'
import { usePages } from '@renderer/hooks/usePages'
import { useSettings } from '@renderer/store/settings'

export const useTopMovies = (): UseQueryResult<CardItem[], Error> => {
  const contentLanguage = useSettings((s) => s.contentLanguage)
  return useQuery({
    queryKey: ['top', 'movie', contentLanguage],
    queryFn: () => getTopMovies(contentLanguage),
    staleTime: 60 * 60 * 1000
  })
}

export const useTopTv = (): UseQueryResult<CardItem[], Error> => {
  const contentLanguage = useSettings((s) => s.contentLanguage)
  return useQuery({
    queryKey: ['top', 'tv', contentLanguage],
    queryFn: () => getTopTv(contentLanguage),
    staleTime: 60 * 60 * 1000
  })
}

export const useTopAnime = (top: AnimeTop): UseInfiniteQueryResult<CardItem[], Error> => {
  const contentLanguage = useSettings((s) => s.contentLanguage)
  return usePages(['top', 'anime', top, contentLanguage], (page) =>
    getAnimeTop(top, {}, page, contentLanguage)
  )
}
