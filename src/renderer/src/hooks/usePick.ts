import { useQueries, type UseInfiniteQueryResult } from '@tanstack/react-query'
import type { Page } from '@renderer/api/cards'
import { countTitles, getDeck, getMix } from '@renderer/api/pick'
import type { CardItem } from '@renderer/components/home/Top'
import { usePages } from '@renderer/hooks/usePages'
import type { Answers } from '@renderer/lib/pick'
import { cardKey, type History, type WatchedTitle } from '@renderer/lib/watch'
import { useLibrary } from '@renderer/store/library'
import { useSettings } from '@renderer/store/settings'
import { useSync } from '@renderer/store/shikimoriSync'

export function known(
  { favorites, history }: { favorites: CardItem[]; history: History },
  finished: Record<number, WatchedTitle | null>
): Map<string, CardItem> {
  const elsewhere = Object.values(finished).flatMap((f) => (f ? [f.item] : []))
  const items = [...favorites, ...Object.values(history).map((e) => e.item), ...elsewhere]
  return new Map(items.map((item) => [cardKey(item), item]))
}

export const deckKey = (answers: Answers, language: string): unknown[] => [
  'pick',
  language,
  answers
]

export const useDeck = (answers: Answers): UseInfiniteQueryResult<CardItem[], Error> => {
  const language = useSettings((s) => s.contentLanguage)
  const load = (part: number): Promise<Page> => {
    if (Object.keys(answers).length) return getDeck(answers, part, language)
    const library = known(useLibrary.getState(), useSync.getState().finished)
    return getMix([...library.values()], part, language)
  }
  return usePages(deckKey(answers, language), load, Infinity)
}

export function useCounts(variants: Answers[]): (number | undefined)[] {
  const language = useSettings((s) => s.contentLanguage)
  return useQueries({
    queries: variants.map((answers) => ({
      queryKey: ['pick', 'count', language, answers],
      queryFn: () => countTitles(answers, language),
      staleTime: 60 * 60 * 1000
    }))
  }).map((r) => r.data)
}
