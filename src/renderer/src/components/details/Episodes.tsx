import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IconCheck, IconDownload } from '@tabler/icons-react'
import FadeImage from '@renderer/components/global/FadeImage'
import Rating from '@renderer/components/details/Rating'
import ShikimoriStatus from '@renderer/components/details/ShikimoriStatus'
import LoadError from '@renderer/components/global/LoadError'
import { CardItem } from '@renderer/components/home/Top'
import WatchProgress from '@renderer/components/home/WatchProgress'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@renderer/components/ui/select'
import { Skeleton } from '@renderer/components/ui/skeleton'
import { useDownloaded } from '@renderer/hooks/useDownloaded'
import { useEpisodes } from '@renderer/hooks/useEpisodes'
import { animeParts } from '@renderer/lib/shikimori'
import { cn } from '@renderer/lib/utils'
import { cardKey, entryKey, formatDate, isWatched, type EpisodeRef } from '@renderer/lib/watch'
import type { ContentDetails } from '@renderer/pages/Details'
import { seasonKey, setWatched, useLibrary } from '@renderer/store/library'

export default function Episodes({
  item,
  details,
  initialSeason,
  disabled,
  onWatch
}: {
  item: CardItem
  details: ContentDetails
  initialSeason: number
  disabled: boolean
  onWatch: (episode: EpisodeRef) => void
}): React.JSX.Element {
  const { t, i18n } = useTranslation()
  const { seasons } = details
  const [season, setSeason] = useState(initialSeason)
  const current = seasons.find((s) => s.number === season) ?? seasons[0]
  const { data, isLoadingError, refetch } = useEpisodes(item.id, current)
  const { history, ratings } = useLibrary()
  const downloaded = new Set(
    useDownloaded()
      .filter((d) => d.main)
      .map((d) => entryKey(d.item, d.episode))
  )
  const rateable =
    seasons.length > 1 &&
    (ratings[seasonKey(item, season)] !== undefined ||
      Object.values(history).some(
        (e) => e.episode?.season === season && cardKey(e.item) === cardKey(item)
      ))
  const items = seasons.map((s) => ({
    value: s.number,
    label: s.name ?? t('details.season-number', { number: s.number })
  }))

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4 px-12">
        <h2 className="section-title">{t('details.episodes')}</h2>
        <Select
          items={items}
          value={season}
          onValueChange={(value) => value !== null && setSeason(value)}
        >
          <SelectTrigger aria-label={t('details.season')} className="min-w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            {items.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {rateable ? <Rating item={item} season={season} /> : null}
        <ShikimoriStatus
          item={item}
          data={details}
          pick={(anime) =>
            animeParts(
              anime,
              seasons,
              current,
              data?.map((e) => e.airDate)
            )
          }
        />
      </div>
      {isLoadingError ? (
        <LoadError onRetry={refetch} />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(--spacing(56),1fr))] gap-x-5 gap-y-6 px-12">
          {data
            ? data.map((e) => {
                const ref = { season, episode: e.number }
                const aired = e.number < current.first + current.aired
                const entry = history[entryKey(item, ref)]
                const watched = entry !== undefined && isWatched(entry)
                return (
                  <div key={e.number} className="group/episode relative">
                    <button
                      type="button"
                      disabled={disabled || !aired}
                      onClick={() => onWatch(ref)}
                      className={cn(
                        'group/card flex w-full flex-col gap-0.5 text-left text-sm outline-none',
                        !aired && 'opacity-60'
                      )}
                    >
                      <span className="group-enabled/card:group-hover/card:ring-foreground group-focus-visible/card:ring-foreground bg-muted relative mb-2 block aspect-video w-full overflow-hidden rounded-lg ring-2 ring-transparent transition-shadow">
                        {e.still ? (
                          <FadeImage src={e.still} className="size-full object-cover" />
                        ) : null}
                        {downloaded.has(entryKey(item, ref)) ? (
                          <span
                            role="img"
                            aria-label={t('details.downloaded')}
                            title={t('details.downloaded')}
                            className="absolute top-2 left-2 grid size-8 place-items-center rounded-full bg-black/70"
                          >
                            <IconDownload className="size-4" />
                          </span>
                        ) : null}
                        <WatchProgress entry={entry} />
                      </span>
                      <span className="font-medium">
                        {e.number}. {e.name}
                      </span>
                      {!aired ? (
                        <span>
                          {e.airDate
                            ? t('details.airs', { date: formatDate(e.airDate, i18n.language) })
                            : t('details.not-aired')}
                        </span>
                      ) : e.runtime ? (
                        <span className="text-foreground/70">
                          {t('details.runtime-short', { minutes: e.runtime })}
                        </span>
                      ) : null}
                    </button>
                    {aired ? (
                      <button
                        type="button"
                        aria-pressed={watched}
                        aria-label={t('details.watched')}
                        title={t('details.watched')}
                        onClick={() => setWatched(item, !watched, ref)}
                        className={cn(
                          'focus-visible:ring-foreground absolute top-2 right-2 grid size-8 place-items-center rounded-full bg-black/70 opacity-0 transition-opacity outline-none group-hover/episode:opacity-100 focus-visible:opacity-100 focus-visible:ring-2',
                          watched && 'text-yellow-400 opacity-100'
                        )}
                      >
                        <IconCheck className="size-4" />
                      </button>
                    ) : null}
                  </div>
                )
              })
            : Array.from({ length: 8 }, (_, i) => (
                <Skeleton key={i} className="aspect-video rounded-lg" />
              ))}
        </div>
      )}
    </section>
  )
}
