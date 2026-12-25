import {
  keepPreviousData,
  useInfiniteQuery,
  type InfiniteData,
  type UseInfiniteQueryResult
} from '@tanstack/react-query'
import type { Page } from '@renderer/api/cards'
import { CardItem } from '@renderer/components/home/Top'
import { cardKey } from '@renderer/lib/watch'

function flatten(data: InfiniteData<Page>): CardItem[] {
  const seen = new Set<string>()
  const items = data.pages.flatMap((p) => p.items)
  return items.filter((item) => !seen.has(cardKey(item)) && seen.add(cardKey(item)))
}

export const usePages = (
  queryKey: unknown[],
  load: (page: number) => Promise<Page>,
  staleTime = 60 * 60 * 1000
): UseInfiniteQueryResult<CardItem[], Error> =>
  useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => load(pageParam),
    initialPageParam: 1,
    getNextPageParam: (last, _pages, page) =>
      page < Math.min(last.totalPages, 500) ? page + 1 : undefined,
    select: flatten,
    placeholderData: keepPreviousData,
    staleTime,
    gcTime: 24 * 60 * 60 * 1000
  })
