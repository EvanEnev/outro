import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { getTopMovies, getTopTv } from '@renderer/api/top'
import { CardItem } from '@renderer/components/home/Top'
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
