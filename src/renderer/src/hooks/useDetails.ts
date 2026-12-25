import { useQuery, type FetchQueryOptions, type UseQueryResult } from '@tanstack/react-query'
import { useSettings } from '@renderer/store/settings'
import { getMovie, getTv } from '@renderer/api/details'
import { CardItem } from '@renderer/components/home/Top'
import { ContentDetails } from '@renderer/pages/Details'

export const detailsQuery = (
  type: CardItem['type'],
  id: number,
  contentLanguage: string
): FetchQueryOptions<ContentDetails> => ({
  queryKey: ['details', type, contentLanguage, id],
  queryFn: () => (type === 'tv' ? getTv : getMovie)(id, contentLanguage),
  staleTime: 60 * 60 * 1000
})

export const useDetails = (
  type: CardItem['type'],
  id: number
): UseQueryResult<ContentDetails, Error> => {
  const contentLanguage = useSettings((s) => s.contentLanguage)
  return useQuery(detailsQuery(type, id, contentLanguage))
}
