import type { UseInfiniteQueryResult } from '@tanstack/react-query'
import { search } from '@renderer/api/search'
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
