import { useQueries } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { getEpisodeDates, type DatedEpisode } from '@renderer/api/details'
import type { CardItem } from '@renderer/components/home/Top'
import { cardKey, entryKey, isWatched } from '@renderer/lib/watch'
import { useLibrary } from '@renderer/store/library'
import { useSettings } from '@renderer/store/settings'

const DAY = 24 * 60 * 60 * 1000

/** New episodes of favorite shows, then the coming ones of these and of `followed` shows */
export function useEpisodeDates(followed: CardItem[]): {
  aired: CardItem[]
  coming: CardItem[]
  loading: boolean
} {
  const { t, i18n } = useTranslation()
  const contentLanguage = useSettings((s) => s.contentLanguage)
  const { history, favorites } = useLibrary()
  const all = [...favorites.filter((f) => f.type === 'tv'), ...followed]
  const shows = [...new Map(all.map((item) => [cardKey(item), item])).values()]
  const results = useQueries({
    queries: shows.map(({ id }) => ({
      queryKey: ['episode-dates', contentLanguage, id],
      queryFn: () => getEpisodeDates(id, contentLanguage),
      staleTime: 60 * 60 * 1000
    }))
  })

  const now = new Date()
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  const daysTo = (date: string): number => Math.round((Date.parse(date) - today) / DAY)
  const near = new Intl.RelativeTimeFormat(i18n.language, { numeric: 'auto' })
  const day = new Intl.DateTimeFormat(i18n.language, {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC'
  })
  const cards = (list: ({ item: CardItem } & DatedEpisode)[], key: string): CardItem[] =>
    list.map(({ item, episode, date }) => {
      const days = daysTo(date)
      return {
        ...item,
        subtitle: t(key, {
          episode: `S${episode.season}E${episode.episode}`,
          date: Math.abs(days) < 2 ? near.format(days, 'day') : day.format(new Date(date))
        })
      }
    })

  const aired: ({ item: CardItem } & DatedEpisode)[] = []
  const coming: typeof aired = []
  shows.forEach((item, i) => {
    const { data } = results[i]
    const entry = data?.aired && history[entryKey(item, data.aired.episode)]
    if (data?.aired && !(entry && isWatched(entry))) aired.push({ item, ...data.aired })
    else if (data?.coming && daysTo(data.coming.date) >= 0) coming.push({ item, ...data.coming })
  })
  aired.sort((a, b) => b.date.localeCompare(a.date))
  coming.sort((a, b) => a.date.localeCompare(b.date))
  return {
    aired: cards(aired, 'home.aired'),
    coming: cards(coming, 'home.coming'),
    loading: results.some((r) => r.isPending)
  }
}
