import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  IconArrowLeft,
  IconCheck,
  IconDeviceFloppy,
  IconDownload,
  IconFolderOpen,
  IconLink,
  IconPlayerPlayFilled,
  IconRefresh,
  IconSearch,
  IconServer2,
  IconTorii,
  IconTrash,
  IconX
} from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { getDubs } from '@renderer/api/kodik'
import { getFiles, listTorrents, removeTorrent, type Torrent } from '@renderer/api/torrserver'
import Releases, { FilterSelect } from '@renderer/components/details/Releases'
import SourceRow from '@renderer/components/details/SourceRow'
import TorrentStatus from '@renderer/components/details/TorrentStatus'
import DeleteDownloads from '@renderer/components/global/DeleteDownloads'
import LoadBar from '@renderer/components/global/LoadBar'
import PlayerLog from '@renderer/components/global/PlayerLog'
import { CardItem } from '@renderer/components/home/Top'
import { Button } from '@renderer/components/ui/button'
import { Switch } from '@renderer/components/ui/switch'
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle
} from '@renderer/components/ui/drawer'
import { Input } from '@renderer/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '@renderer/components/ui/toggle-group'
import { useDownloaded } from '@renderer/hooks/useDownloaded'
import { useEpisodes } from '@renderer/hooks/useEpisodes'
import { useSize } from '@renderer/hooks/useSize'
import { useTags } from '@renderer/hooks/useTags'
import { teamOf } from '@renderer/lib/kodik'
import { parseTitle, qualityName, type Filter } from '@renderer/lib/releases'
import {
  episodesIn,
  fileName,
  matchEpisode,
  mixOf,
  sameMix,
  saveId,
  type TorrFile
} from '@renderer/lib/torrents'
import {
  absoluteNumber,
  cardKey,
  entryKey,
  isWatched,
  wantedEpisode,
  type Download,
  type EpisodeRef,
  type Season
} from '@renderer/lib/watch'
import { forgetTorrent, setVoices, useLibrary } from '@renderer/store/library'
import { useSettings } from '@renderer/store/settings'
import { cancelSaves, retrySaves, saveFiles, useSaves } from '@renderer/store/saving'
import { cancelDubbing, titleOf, type Picking } from '@renderer/store/watching'
import type { DubProgress } from '../../../../shared/files'

function TorrentRow({
  torrent,
  disabled,
  onClick
}: {
  torrent: Torrent
  disabled: boolean
  onClick: () => void
}): React.JSX.Element {
  const size = useSize()
  const tags = useTags()
  const title = torrent.title || torrent.name || torrent.hash
  const info = parseTitle(torrent.name ?? title)
  return (
    <SourceRow
      lead={qualityName(info.quality)}
      note={info.source}
      tags={[{ label: title }, ...tags(info)]}
      title={torrent.name ?? title}
      disabled={disabled}
      onClick={onClick}
    >
      {torrent.torrent_size ? (
        <span className="text-foreground text-sm">{size(torrent.torrent_size)}</span>
      ) : null}
    </SourceRow>
  )
}

function RemoveTorrent({ hash }: { hash: string }): React.JSX.Element {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [asking, setAsking] = useState(false)

  const remove = async (): Promise<void> => {
    setAsking(false)
    try {
      await removeTorrent(hash)
      forgetTorrent(hash)
    } catch (e) {
      console.error(e)
    }
    await queryClient.invalidateQueries({ queryKey: ['torrserver'] })
  }

  return asking ? (
    <Button
      autoFocus
      variant="destructive"
      size="sm"
      onBlur={() => setAsking(false)}
      onClick={() => void remove()}
    >
      {t('torrserver.remove-confirm')}
    </Button>
  ) : (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={t('torrserver.remove')}
      title={t('torrserver.remove')}
      onClick={() => setAsking(true)}
    >
      <IconTrash />
    </Button>
  )
}

function Torrents({
  item,
  disabled,
  onPick
}: {
  item: CardItem
  disabled: boolean
  onPick: (hash: string) => void
}): React.JSX.Element {
  const { t } = useTranslation()
  const server = useSettings((s) => s.torrServer)
  const { data, isError } = useQuery({
    queryKey: ['torrserver', server, 'list'],
    queryFn: listTorrents,
    staleTime: 0
  })

  if (isError) return <p className="text-muted-foreground">{t('torrserver.offline', { server })}</p>
  if (!data) return <p className="text-muted-foreground">{t('torrserver.loading')}</p>
  if (!data.length) return <p className="text-muted-foreground">{t('torrserver.empty')}</p>

  const own = (title: string): number => Number(title.includes(item.title))
  return (
    <ul className="-mx-3">
      {data
        .toSorted((a, b) => own(b.title) - own(a.title))
        .map((torrent) => (
          <li key={torrent.hash} className="flex items-start gap-1 *:first:min-w-0 *:last:mt-2.5">
            <TorrentRow
              torrent={torrent}
              disabled={disabled}
              onClick={() => onPick(torrent.hash)}
            />
            <RemoveTorrent hash={torrent.hash} />
          </li>
        ))}
    </ul>
  )
}

function SavedMark(): React.JSX.Element {
  const { t } = useTranslation()
  return (
    <span className="flex items-center gap-1">
      <IconDeviceFloppy className="size-4 text-yellow-400" />
      {t('save.saved')}
    </span>
  )
}

function EpisodeRow({
  item,
  season,
  episode,
  file,
  saved,
  disabled,
  onClick
}: {
  item: CardItem
  season: Season
  episode: EpisodeRef
  file: TorrFile
  saved: boolean
  disabled: boolean
  onClick: () => void
}): React.JSX.Element {
  const { t } = useTranslation()
  const size = useSize()
  const { data } = useEpisodes(item.id, season)
  const entry = useLibrary((s) => s.history[entryKey(item, episode)])
  return (
    <SourceRow
      lead={`S${episode.season}E${episode.episode}`}
      name={data?.find((e) => e.number === episode.episode)?.name}
      title={fileName(file.path)}
      disabled={disabled}
      onClick={onClick}
    >
      <span className="text-foreground text-sm">{size(file.length)}</span>
      {saved ? <SavedMark /> : null}
      {entry && isWatched(entry) ? (
        <span className="flex items-center gap-1">
          <IconCheck className="size-4 text-yellow-400" />
          {t('details.watched')}
        </span>
      ) : null}
    </SourceRow>
  )
}

function SaveButton({
  id,
  copy,
  onSave
}: {
  id: string
  copy: Download | undefined
  onSave: () => void
}): React.JSX.Element {
  const { t } = useTranslation()
  const waits = useSaves((s) => id in s)
  const label = t(waits ? 'save.cancel' : copy ? 'save.open' : 'save.one')
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      title={label}
      onClick={() => {
        if (waits) cancelSaves([id])
        else if (copy) void window.api.files.show(copy.file)
        else onSave()
      }}
    >
      {waits ? <IconX /> : copy ? <IconFolderOpen /> : <IconDownload />}
    </Button>
  )
}

function SaveStatus({ id }: { id: string }): React.JSX.Element | null {
  const { t } = useTranslation()
  const save = useSaves((s) => s[id])
  if (!save) return null
  const label = t(`load.${save.stage}`)
  return (
    <div className="px-3 pb-3">
      {save.stage === 'queue' ? (
        <p className="text-muted-foreground text-sm">{label}</p>
      ) : save.stage === 'paused' ? (
        <div className="flex items-center gap-3 text-sm">
          <p className="text-destructive">{label}</p>
          <Button variant="secondary" size="sm" onClick={retrySaves}>
            <IconRefresh />
            {t('error.retry')}
          </Button>
        </div>
      ) : (
        <LoadBar label={label} share={save.share} />
      )}
    </div>
  )
}

function Files({
  item,
  hash,
  seasons,
  episode,
  disabled,
  onPick
}: {
  item: CardItem
  hash: string
  seasons: Season[]
  episode: EpisodeRef | undefined
  disabled: boolean
  onPick: (file: TorrFile, episode?: EpisodeRef) => void
}): React.JSX.Element {
  const { t } = useTranslation()
  const size = useSize()
  const server = useSettings((s) => s.torrServer)
  const { data, isError } = useQuery({
    queryKey: ['torrserver', server, 'files', hash],
    queryFn: () => getFiles(hash),
    retry: false
  })
  const [chosenSeason, setSeason] = useState<number | null>()
  const voices = useLibrary((s) => s.voices[cardKey(item)])
  const saves = useSaves()
  const copies = new Map(
    useDownloaded()
      .filter((d) => d.hash === hash)
      .map((d) => [d.id, d])
  )
  const { data: dubs = [] } = useQuery({
    queryKey: ['kodik', entryKey(item, episode)],
    queryFn: () => getDubs(item, episode),
    enabled: item.anime === true,
    retry: false,
    staleTime: 10 * 60 * 1000
  })

  if (isError) return <p className="text-destructive">{t('player.torrserver')}</p>
  if (!data) {
    return <TorrentStatus hash={hash} label={t('torrserver.waiting')} />
  }
  if (!data.length) return <p className="text-muted-foreground">{t('torrserver.no-video')}</p>

  const wanted = episode && matchEpisode(data, episode, absoluteNumber(seasons, episode))
  const refs = episodesIn(data, seasons, wanted !== undefined || episode?.season === 1)
  const inside = [...new Set([...refs.values()].map((r) => r.season))].sort((a, b) => a - b)
  const own = episode && inside.includes(episode.season) ? episode.season : null
  const season = inside.length < 2 ? null : chosenSeason === undefined ? own : chosenSeason

  const shown = data.filter((file) => season === null || refs.get(file.id)?.season === season)
  const save = (files: TorrFile[]): void =>
    void saveFiles(
      item,
      hash,
      files.map((file) => ({
        file,
        episode: refs.get(file.id) ?? (files.length === 1 ? episode : undefined)
      }))
    )
  // With another dub or subtitles chosen it is a different video, and it can be saved as well
  const copyOf = (file: TorrFile): Download | undefined => {
    const copy = copies.get(file.id)
    return copy && sameMix(copy.mix, mixOf(file, voices)) ? copy : undefined
  }
  const unsaved = shown.filter((file) => !copyOf(file))
  const saving = shown.map((file) => saveId(hash, file)).filter((id) => id in saves)

  const kinds = (['audio', 'subtitles'] as const).map((kind) => ({
    kind,
    labels: [...new Set(data.flatMap((f) => f[kind] ?? []).map((track) => track.label))].sort()
  }))

  return (
    <>
      {kinds.map(({ kind, labels }) =>
        labels.length ? (
          <div key={kind} className="flex items-center justify-between gap-4">
            {t(`torrserver.${kind}`)}
            <FilterSelect
              all={t('torrserver.built-in')}
              value={labels.find((label) => label === voices?.[kind]) ?? null}
              values={labels}
              label={(label) => label || t('torrserver.separate')}
              onChange={(label) =>
                setVoices(item, {
                  [kind]: label ?? undefined,
                  ...(kind === 'audio' ? { over: undefined } : {})
                })
              }
            />
          </div>
        ) : null
      )}
      {dubs.some((dub) => !dub.subtitles) || voices?.over ? (
        <div className="flex items-center justify-between gap-4">
          <span className="flex flex-col">
            {t('kodik.over')}
            <span className="text-muted-foreground text-sm">{t('kodik.over-hint')}</span>
          </span>
          <FilterSelect
            all={t('kodik.over-none')}
            value={voices?.over ?? null}
            values={dubs.filter((dub) => !dub.subtitles).map((dub) => dub.name)}
            label={teamOf}
            onChange={(name) => setVoices(item, { over: name ?? undefined, audio: undefined })}
          />
        </div>
      ) : null}
      {item.anime && episode ? (
        <label className="flex items-center justify-between gap-4">
          {t('torrserver.skip-intros')}
          <Switch
            checked={!voices?.intros}
            onCheckedChange={(skip) => setVoices(item, { intros: !skip })}
          />
        </label>
      ) : null}
      {wanted || shown.length > 1 ? (
        <div className="flex flex-wrap items-center gap-2">
          {inside.length > 1 ? (
            <FilterSelect
              all={t('release.any-season')}
              value={season}
              values={inside}
              label={(number) => t('details.season-number', { number })}
              onChange={setSeason}
            />
          ) : null}
          {shown.length > 1 && (unsaved.length || saving.length) ? (
            <Button
              variant="secondary"
              onClick={() => (saving.length ? cancelSaves(saving) : save(unsaved))}
            >
              {saving.length ? <IconX /> : <IconDownload />}
              {t(
                saving.length
                  ? 'save.cancel'
                  : unsaved.length < shown.length
                    ? 'save.rest'
                    : 'save.all'
              )}
            </Button>
          ) : null}
          {wanted ? (
            <Button className="ml-auto" disabled={disabled} onClick={() => onPick(wanted, episode)}>
              <IconPlayerPlayFilled />
              {t('details.watch')} S{episode.season}E{episode.episode}
            </Button>
          ) : null}
        </div>
      ) : null}
      <ul className="-mx-3">
        {shown.map((file) => {
          const ref = refs.get(file.id)
          const copy = copyOf(file)
          return (
            <li key={file.id}>
              <div className="flex items-start gap-1 *:first:min-w-0 *:last:mt-2.5 *:last:shrink-0">
                {ref ? (
                  <EpisodeRow
                    item={item}
                    season={seasons.find((s) => s.number === ref.season)!}
                    episode={ref}
                    file={file}
                    saved={copy !== undefined}
                    disabled={disabled}
                    onClick={() => onPick(file, ref)}
                  />
                ) : (
                  <SourceRow
                    title={fileName(file.path)}
                    disabled={disabled}
                    onClick={() => onPick(file, episode)}
                  >
                    <span className="text-foreground text-sm">{size(file.length)}</span>
                    {copy ? <SavedMark /> : null}
                  </SourceRow>
                )}
                <div className="flex">
                  {copy ? <DeleteDownloads downloads={[copy]} /> : null}
                  <SaveButton id={saveId(hash, file)} copy={copy} onSave={() => save([file])} />
                </div>
              </div>
              <SaveStatus id={saveId(hash, file)} />
            </li>
          )
        })}
      </ul>
    </>
  )
}

export default function WatchDrawer({
  item,
  titles,
  queries,
  seasons,
  picking: current,
  disabled,
  dubbing,
  loading,
  onPicking,
  onSource,
  onFile,
  onTorrent,
  onLink,
  onSave
}: {
  item: CardItem
  titles: string[] | undefined
  queries: string[] | undefined
  seasons: Season[]
  picking: Picking | null
  disabled: boolean
  dubbing: DubProgress | null
  loading: string | undefined
  onPicking: (picking: Picking | null) => void
  onSource: (source: string) => void
  onFile: (hash: string, file: TorrFile, episode?: EpisodeRef) => void
  onTorrent: (hash: string) => void
  onLink: (link: string) => void
  onSave: (link: string) => void
}): React.JSX.Element {
  const { t } = useTranslation()
  const hasParser = useSettings((s) => s.parserUrl !== '')
  const [picking, setShown] = useState(current)
  const [chosenQueries, setQueries] = useState<{ parser?: string; nyaa?: string }>({})
  const [filter, setFilter] = useState<Filter>({})
  if (current && current !== picking) {
    setShown(current)
    if (current.episode?.season !== picking?.episode?.season) {
      setFilter({ ...filter, season: undefined })
    }
  }
  const season = seasons.find((s) => s.number === picking?.episode?.season && s.first === 1)?.number
  const [chosenTab, setTab] = useState<'parser' | 'nyaa' | 'torrserver' | 'link'>()
  const tab = chosenTab ?? (hasParser ? 'parser' : item.anime ? 'nyaa' : 'torrserver')

  return (
    <Drawer
      open={current !== null}
      onOpenChange={(open) => !open && onPicking(null)}
      swipeDirection="right"
    >
      <DrawerContent className="data-[swipe-axis=x]:sm:[--drawer-content-width:46rem]">
        <DrawerHeader>
          <DrawerTitle className="text-lg">{titleOf(item, picking?.episode)}</DrawerTitle>
          <DrawerDescription>
            {t(
              !picking?.hash
                ? 'player.hint'
                : picking.episode
                  ? 'torrserver.pick-episode'
                  : 'torrserver.pick-file'
            )}
          </DrawerDescription>
        </DrawerHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
          {picking?.error ? (
            <div role="alert" className="flex flex-col items-start gap-2">
              <p className="text-destructive">{t(`player.${picking.error}`)}</p>
              {['no-player', 'failed', 'stalled'].includes(picking.error) ? <PlayerLog /> : null}
            </div>
          ) : null}
          {dubbing ? (
            <div className="flex items-center gap-4">
              <LoadBar
                className="flex-1"
                label={t(`load.${dubbing.stage}`)}
                share={dubbing.share}
              />
              <Button variant="secondary" onClick={cancelDubbing}>
                <IconX />
                {t('kodik.cancel')}
              </Button>
            </div>
          ) : disabled && loading ? (
            <TorrentStatus hash={loading} label={t('load.start')} />
          ) : disabled ? (
            <LoadBar label={t('player.opening')} />
          ) : null}
          {picking?.hash ? (
            <>
              <Button
                variant="ghost"
                className="self-start"
                onClick={() => onPicking({ episode: picking.episode })}
              >
                <IconArrowLeft />
                {t('torrserver.back')}
              </Button>
              <Files
                key={picking.hash}
                item={item}
                hash={picking.hash}
                seasons={seasons}
                episode={picking.episode}
                disabled={disabled}
                onPick={(file, episode) => onFile(picking.hash!, file, episode)}
              />
            </>
          ) : (
            <>
              <ToggleGroup
                aria-label={t('torrserver.source')}
                value={[tab]}
                onValueChange={([next]) => next && setTab(next as typeof tab)}
              >
                <ToggleGroupItem value="parser">
                  <IconSearch />
                  {t('parser.title')}
                </ToggleGroupItem>
                {item.anime ? (
                  <>
                    <ToggleGroupItem value="nyaa">
                      <IconTorii />
                      Nyaa
                    </ToggleGroupItem>
                  </>
                ) : null}
                <ToggleGroupItem value="torrserver">
                  <IconServer2 />
                  {t('torrserver.title')}
                </ToggleGroupItem>
                <ToggleGroupItem value="link">
                  <IconLink />
                  {t('player.link')}
                </ToggleGroupItem>
              </ToggleGroup>
              {tab === 'parser' || tab === 'nyaa' ? (
                <Releases
                  key={tab}
                  source={tab}
                  type={item.type}
                  queries={tab === 'nyaa' ? titles : queries}
                  query={chosenQueries[tab] ?? (tab === 'nyaa' ? titles : queries)?.[0] ?? ''}
                  season={season}
                  episode={picking?.episode && wantedEpisode(seasons, picking.episode)}
                  filter={filter}
                  disabled={disabled}
                  onQuery={(query) => setQueries({ ...chosenQueries, [tab]: query })}
                  onFilter={setFilter}
                  onPick={onLink}
                  // Anime always opens the list, and its files are saved from there
                  onSave={item.anime ? undefined : onSave}
                />
              ) : tab === 'torrserver' ? (
                <Torrents item={item} disabled={disabled} onPick={onTorrent} />
              ) : (
                <>
                  <form
                    className="flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault()
                      onSource(String(new FormData(e.currentTarget).get('url')).trim())
                    }}
                  >
                    <Input
                      name="url"
                      type="url"
                      required
                      pattern="\s*(https?://|magnet:\?).+"
                      title={t('player.url')}
                      placeholder={t('player.url')}
                      aria-label={t('player.url')}
                    />
                    <Button type="submit" disabled={disabled}>
                      {t('player.open')}
                    </Button>
                  </form>
                  <Button
                    variant="secondary"
                    disabled={disabled}
                    onClick={async () => {
                      const file = await window.api.player.pickFile('video')
                      if (file) onSource(file)
                    }}
                  >
                    <IconFolderOpen />
                    {t('player.file')}
                  </Button>
                </>
              )}
            </>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  )
}
