import { useQuery, type UseInfiniteQueryResult, type UseQueryResult } from '@tanstack/react-query'
import {
  getAnimeParts,
  getFranchise,
  getFranchises,
  searchFranchises,
  type Franchise
} from '@renderer/api/franchises'
import type { CardItem } from '@renderer/components/home/Top'
import { usePages } from '@renderer/hooks/usePages'
import { cardKey } from '@renderer/lib/watch'
import { useSettings } from '@renderer/store/settings'

export const useFranchises = (query: string): UseInfiniteQueryResult<Franchise[], Error> => {
  const contentLanguage = useSettings((s) => s.contentLanguage)
  return usePages(['franchises', contentLanguage, query], (page) =>
    query ? searchFranchises(query, page, contentLanguage) : getFranchises(page, contentLanguage)
  )
}

export const useFranchise = (
  id: number
): UseQueryResult<{ title: string; movies: CardItem[] }, Error> => {
  const contentLanguage = useSettings((s) => s.contentLanguage)
  return useQuery({
    queryKey: ['franchise', contentLanguage, id],
    queryFn: () => getFranchise(id, contentLanguage),
    staleTime: 60 * 60 * 1000
  })
}

export const useAnimeParts = (item: CardItem): UseQueryResult<CardItem[], Error> => {
  const contentLanguage = useSettings((s) => s.contentLanguage)
  return useQuery({
    queryKey: ['anime-parts', contentLanguage, cardKey(item)],
    queryFn: () => getAnimeParts(item, contentLanguage),
    staleTime: 60 * 60 * 1000
  })
}
