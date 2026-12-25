import { useQuery, type UseInfiniteQueryResult, type UseQueryResult } from '@tanstack/react-query'
import { discover, getGenres, getStudio, type Filters } from '@renderer/api/catalog'
import { getAnimeGenres } from '@renderer/api/shikimori'
import { CardItem } from '@renderer/components/home/Top'
import { usePages } from '@renderer/hooks/usePages'
import { useSettings } from '@renderer/store/settings'

export const useCatalog = (
  type: CardItem['type'] | undefined,
  filters: Filters
): UseInfiniteQueryResult<CardItem[], Error> => {
  const contentLanguage = useSettings((s) => s.contentLanguage)
  return usePages(['catalog', type, contentLanguage, filters], (page) =>
    discover(type, filters, page, contentLanguage)
  )
}

export const useGenres = (
  type: CardItem['type'] | 'anime'
): UseQueryResult<{ id: number; name: string }[], Error> => {
  const contentLanguage = useSettings((s) => s.contentLanguage)
  return useQuery({
    queryKey: ['genres', type, contentLanguage],
    queryFn: () =>
      type === 'anime' ? getAnimeGenres(contentLanguage) : getGenres(type, contentLanguage),
    staleTime: 60 * 60 * 1000
  })
}

export const useStudio = (id?: string): UseQueryResult<string, Error> =>
  useQuery({
    queryKey: ['studio', id],
    queryFn: () => getStudio(Number(id)),
    enabled: id !== undefined,
    staleTime: Infinity
  })
