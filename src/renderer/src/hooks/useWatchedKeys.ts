import { useQueries } from '@tanstack/react-query'
import type { CardItem } from '@renderer/components/home/Top'
import { detailsQuery } from '@renderer/hooks/useDetails'
import { airedEpisodes, allWatched, cardKey, isWatched } from '@renderer/lib/watch'
import { useLibrary } from '@renderer/store/library'
import { useSettings } from '@renderer/store/settings'
import { useSync } from '@renderer/store/shikimoriSync'

export function useWatchedKeys(items: CardItem[]): Set<string> {
  const history = useLibrary((s) => s.history)
  const finished = useSync((s) => s.finished)
  const contentLanguage = useSettings((s) => s.contentLanguage)

  const entries = Object.values(history).filter(isWatched)
  const films = entries.filter((e) => !e.episode).map((e) => cardKey(e.item))
  const elsewhere = Object.values(finished).flatMap((f) => (f ? [cardKey(f.item)] : []))
  const started = new Set(entries.filter((e) => e.episode).map((e) => cardKey(e.item)))
  const shows = items.filter((item) => started.has(cardKey(item)))
  const details = useQueries({
    queries: shows.map(({ id }) => detailsQuery('tv', id, contentLanguage))
  })
  const whole = shows.filter((item, i) => {
    const data = details[i].data
    return data && allWatched(history, item, airedEpisodes(data.seasons))
  })
  return new Set([...films, ...elsewhere, ...whole.map(cardKey)])
}
