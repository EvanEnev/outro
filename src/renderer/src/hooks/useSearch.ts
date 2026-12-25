import { useQuery, type UseInfiniteQueryResult, type UseQueryResult } from '@tanstack/react-query'
import {
  search,
  searchPeople,
  searchStudios,
  type FoundPerson,
  type Studio
} from '@renderer/api/search'
import { CardItem } from '@renderer/components/home/Top'
import { usePages } from '@renderer/hooks/usePages'
import { useSettings } from '@renderer/store/settings'

export const useSearch = (
  type: CardItem['type'],
  query: string
): UseInfiniteQueryResult<CardItem[], Error> => {
  const contentLanguage = useSettings((s) => s.contentLanguage)
  return usePages(['search', type, contentLanguage, query], (page) =>
    search(type, query, page, contentLanguage)
  )
}

const HOUR = 60 * 60 * 1000

export const usePeopleSearch = (query: string): UseQueryResult<FoundPerson[], Error> => {
  const contentLanguage = useSettings((s) => s.contentLanguage)
  return useQuery({
    queryKey: ['search', 'person', contentLanguage, query],
    queryFn: () => searchPeople(query, contentLanguage),
    staleTime: HOUR
  })
}

export const useStudioSearch = (query: string): UseQueryResult<Studio[], Error> =>
  useQuery({
    queryKey: ['search', 'studio', query],
    queryFn: () => searchStudios(query),
    staleTime: HOUR
  })
