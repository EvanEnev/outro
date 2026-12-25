import { useQueries } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { getNewEpisode } from '@renderer/api/details'
import type { CardItem } from '@renderer/components/home/Top'
import { entryKey, isFinished } from '@renderer/lib/watch'
import { useLibrary } from '@renderer/store/library'
import { useSettings } from '@renderer/store/settings'

export function useNewEpisodes(): CardItem[] {
  const { i18n } = useTranslation()
  const contentLanguage = useSettings((s) => s.contentLanguage)
  const history = useLibrary((s) => s.history)
  const day = new Intl.DateTimeFormat(i18n.language, {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC'
  })
  const shows = useLibrary((s) => s.favorites).filter((f) => f.type === 'tv')
  const results = useQueries({
    queries: shows.map(({ id }) => ({
      queryKey: ['new-episode', contentLanguage, id],
      queryFn: () => getNewEpisode(id, contentLanguage),
      staleTime: 60 * 60 * 1000
    }))
  })

  return shows
    .flatMap((item, i) => {
      const fresh = results[i].data
      const entry = fresh && history[entryKey(item, fresh.episode)]
      return fresh && !(entry && isFinished(entry)) ? [{ item, ...fresh }] : []
    })
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(({ item, episode, date }) => ({
      ...item,
      subtitle: `S${episode.season}E${episode.episode}, ${day.format(new Date(date))}`
    }))
}
