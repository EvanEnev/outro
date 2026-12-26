import { useQuery } from '@tanstack/react-query'
import { getScores } from '@renderer/api/kinopoisk'
import type { Scores } from '@renderer/lib/kinopoisk'
import { useSettings } from '@renderer/store/settings'

export function useScores(wikidata: string | null): Scores {
  const enabled = useSettings((s) => s.scores) && wikidata !== null
  const { data } = useQuery({
    queryKey: ['scores', wikidata],
    queryFn: () => getScores(wikidata!),
    enabled,
    staleTime: 24 * 60 * 60 * 1000
  })
  return (enabled && data) || {}
}
