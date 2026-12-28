import { IconBookmark, IconDownload, IconEyeCheck } from '@tabler/icons-react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import DeleteDownloads from '@renderer/components/global/DeleteDownloads'
import LibraryGrid from '@renderer/components/home/LibraryGrid'
import { ToggleGroup, ToggleGroupItem } from '@renderer/components/ui/toggle-group'
import { useDownloaded } from '@renderer/hooks/useDownloaded'
import { useFinished } from '@renderer/hooks/useFinished'
import { useSize } from '@renderer/hooks/useSize'
import {
  cardKey,
  downloadedTitles,
  entryKey,
  isWatched,
  totalSize,
  watchedTitles,
  type Download
} from '@renderer/lib/watch'
import { useLibrary } from '@renderer/store/library'
import { useOffline } from '@renderer/store/network'

const LISTS = [
  { value: 'favorites', Icon: IconBookmark },
  { value: 'watched', Icon: IconEyeCheck },
  { value: 'downloads', Icon: IconDownload }
] as const

function Disk({ downloads }: { downloads: Download[] }): React.JSX.Element {
  const { t } = useTranslation()
  const size = useSize()
  const history = useLibrary((s) => s.history)
  const { data: free } = useQuery({
    queryKey: ['space', downloads.map((d) => d.file)],
    queryFn: () => window.api.files.space(downloads[0].file),
    placeholderData: keepPreviousData,
    staleTime: 0
  })
  const watched = downloads.filter((d) => {
    const entry = d.main && history[entryKey(d.item, d.episode)]
    return entry && isWatched(entry)
  })
  const used = size(totalSize(downloads))

  return (
    <div className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-2">
      <span className="text-muted-foreground text-sm">
        {free === undefined ? used : t('downloads.space', { used, free: size(free) })}
      </span>
      {watched.length ? (
        <DeleteDownloads downloads={watched} label={t('downloads.delete-watched')} />
      ) : null}
    </div>
  )
}

export default function Library(): React.JSX.Element {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const offline = useOffline()
  const { favorites, history } = useLibrary()
  const finished = useFinished()
  const size = useSize()
  const downloads = useDownloaded()
  const downloaded = downloadedTitles(downloads)
  const filesOf = new Map(downloaded.map(({ item, files }) => [cardKey(item), files]))

  const lists = LISTS.filter(({ value }) => value !== 'downloads' || downloaded.length)
  const first = offline && downloaded.length ? 'downloads' : 'favorites'
  const list = lists.find(({ value }) => value === params.get('list'))?.value ?? first
  const titles =
    list === 'favorites'
      ? favorites.map((item) => ({ item, episodes: 0 }))
      : list === 'watched'
        ? watchedTitles(history, finished)
        : downloaded
  const years = new Map(titles.map(({ item }) => [cardKey(item), item.subtitle]))

  return (
    <LibraryGrid
      title={t('nav.library')}
      items={titles.map(({ item, episodes }) => ({
        ...item,
        subtitle: [
          episodes ? t('watched.episodes', { count: episodes }) : item.subtitle,
          list === 'downloads' && size(totalSize(filesOf.get(cardKey(item)) ?? []))
        ]
          .filter(Boolean)
          .join(', ')
      }))}
      year={(item) => years.get(cardKey(item))}
      marks={list !== 'watched'}
      empty={t(`${list}.empty`)}
      actions={
        list === 'downloads'
          ? (item) => (
              <DeleteDownloads
                downloads={filesOf.get(cardKey(item)) ?? []}
                className="absolute top-2 left-2 rounded-full bg-black/70"
              />
            )
          : undefined
      }
    >
      <ToggleGroup
        aria-label={t('library.list')}
        value={[list]}
        onValueChange={([next]) => {
          if (!next) return
          const rest = new URLSearchParams(params)
          rest.set('list', next)
          // The other list may have nothing from that year, and then the year is not in its filter
          rest.delete('year')
          setParams(rest, { replace: true })
        }}
      >
        {lists.map(({ value, Icon }) => (
          <ToggleGroupItem key={value} value={value}>
            <Icon />
            {t(`nav.${value}`)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {list === 'downloads' ? <Disk downloads={downloads} /> : null}
    </LibraryGrid>
  )
}
