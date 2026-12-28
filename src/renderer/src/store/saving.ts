import type { QueryClient } from '@tanstack/react-query'
import { create } from 'zustand'
import { getFiles } from '@renderer/api/torrserver'
import type { CardItem } from '@renderer/components/home/Top'
import { toast } from '@renderer/components/ui/toast'
import { detailsQuery } from '@renderer/hooks/useDetails'
import { episodesQuery, keptEpisodes } from '@renderer/hooks/useEpisodes'
import { formatSize } from '@renderer/hooks/useSize'
import i18n from '@renderer/i18n'
import { fileName, mixOf, saveId, torrentOf, type TorrFile } from '@renderer/lib/torrents'
import { cardKey, episodesAfter, isMain, type Download, type EpisodeRef } from '@renderer/lib/watch'
import { downloadOf, keepImages, savedAs, useDownloads, type Job } from '@renderer/store/downloads'
import { seasonKey, useLibrary } from '@renderer/store/library'
import { useSettings } from '@renderer/store/settings'
import { DubError, dubOver, findFile, mediaOf, useWatching } from '@renderer/store/watching'
import type { DubProgress } from '../../../shared/files'

export interface Save {
  /** `paused` after a failure, until it is retried */
  stage: 'queue' | DubProgress['stage'] | 'file' | 'paused'
  share: number
}

export const useSaves = create<Record<string, Save>>()(() => ({}))

const controllers = new Map<string, AbortController>()

const waits = (id: string): boolean => id in useSaves.getState()

const omit = <T>(all: Record<string, T>, id: string): Record<string, T> =>
  Object.fromEntries(Object.entries(all).filter(([key]) => key !== id))

const forget = (id: string): void => {
  controllers.delete(id)
  useDownloads.setState((s) => ({ queue: omit(s.queue, id) }))
  useSaves.setState((s) => omit(s, id), true)
}

const report = (id: string, save: Save): void => {
  if (waits(id)) useSaves.setState({ [id]: save })
}

/** The share of the dub says nothing about the file */
const setStage = (id: string, stage: Save['stage']): void => {
  const { stage: before, share } = useSaves.getState()[id] ?? {}
  const loaded = before === 'file' || before === 'paused' || before === 'queue'
  report(id, { stage, share: loaded ? share : 0 })
}

export function cancelSaves(ids: string[]): void {
  const { queue } = useDownloads.getState()
  for (const id of ids.filter(waits)) {
    controllers.get(id)?.abort()
    void window.api.files.cancel(id, queue[id]?.target)
    forget(id)
  }
}

let client: QueryClient

/** The page of a downloaded title has to open without the network */
async function keepPage({ item, episode }: Download): Promise<void> {
  const { contentLanguage } = useSettings.getState()
  const details = await client.fetchQuery(detailsQuery(item.type, item.id, contentLanguage))
  useDownloads.setState((s) => ({ details: { ...s.details, [cardKey(item)]: details } }))
  const season = details.seasons.find((s) => s.number === episode?.season)
  if (!season) return
  const episodes = await client.fetchQuery(episodesQuery(item.id, season, contentLanguage))
  useDownloads.setState((s) => ({
    episodes: { ...s.episodes, [keptEpisodes(item.id, season)]: episodes }
  }))
}

function remember(download: Download): void {
  const id = saveId(download.hash, download)
  useDownloads.setState((s) => ({ files: { ...s.files, [id]: download } }))
  keepPage(download)
    .catch((e) => console.warn('Страница не сохранилась для просмотра без сети:', e))
    .finally(keepImages)
}

async function saveOne(job: Job, signal: AbortSignal): Promise<string | undefined> {
  const { id, item, episode, hash, file, mix, main, folder } = job
  const media = mediaOf(hash, file, mix)
  const track =
    mix.over &&
    (await dubOver(item, mix.over, media.source, episode, (now) => report(id, now), signal))
  const audio = track || media.audio
  const { subtitles } = media
  const target =
    job.target ??
    (await window.api.files.target(folder, fileName(file.path), Boolean(audio || subtitles)))
  if (signal.aborted) return undefined
  useDownloads.setState((s) => ({ queue: { ...s.queue, [id]: { ...job, target } } }))
  setStage(id, 'file')
  const { file: path, problem } = await window.api.files.save({
    id,
    file: target,
    size: file.length,
    source: media.source,
    audio,
    subtitles
  })
  if (problem) throw new DubError(problem)
  if (!path) return undefined
  remember({
    item,
    episode,
    file: path,
    savedAt: Date.now(),
    hash,
    id: file.id,
    path: file.path,
    size: file.length,
    mix,
    main
  })
  return path
}

let running = false

/** One at a time: TorrServer keeps a single cache for everything it reads */
async function run(): Promise<void> {
  if (running) return
  running = true
  const saved: string[] = []
  const dropped: DubError[] = []
  let paused = 0
  for (;;) {
    const saves = useSaves.getState()
    const job = Object.values(useDownloads.getState().queue).find(
      ({ id }) => saves[id]?.stage === 'queue'
    )
    if (!job) break
    const controller = new AbortController()
    controllers.set(job.id, controller)
    try {
      const path = await saveOne(job, controller.signal)
      if (path) saved.push(path)
      if (!controller.signal.aborted) forget(job.id)
    } catch (e) {
      if (controller.signal.aborted) continue
      console.error(e)
      if (e instanceof DubError) {
        dropped.push(e)
        forget(job.id)
      } else {
        paused++
        setStage(job.id, 'paused')
      }
    }
  }
  running = false

  if (saved.length) {
    toast.add({
      type: 'success',
      title: i18n.t('save.done', { count: saved.length }),
      actionProps: {
        children: i18n.t('save.show'),
        onClick: () => void window.api.files.show(saved[0])
      }
    })
  }
  if (dropped.length) {
    toast.add({
      type: 'error',
      title: i18n.t('save.failed', { count: dropped.length }),
      description: i18n.t(`player.${dropped[0].problem}`),
      timeout: 0
    })
  }
  if (paused) {
    toast.add({
      type: 'error',
      title: i18n.t('load.paused'),
      description: i18n.t('save.hint'),
      timeout: 0,
      actionProps: { children: i18n.t('error.retry'), onClick: retrySaves }
    })
  }
}

export function retrySaves(): void {
  for (const [id, { stage }] of Object.entries(useSaves.getState())) {
    if (stage === 'paused') setStage(id, 'queue')
  }
  void run()
}

/** What saving ahead leaves free on the disk */
const RESERVE = 10e9

/** `ahead`: nobody asked for these files right now, so they do not take the last of the disk */
async function fits(folder: string, jobs: Job[], ahead: boolean): Promise<boolean> {
  const saves = useSaves.getState()
  const queued = Object.values(useDownloads.getState().queue).filter((j) => j.folder === folder)
  const need = [...queued, ...jobs].reduce(
    (sum, { id, file }) => sum + file.length * (1 - (saves[id]?.share ?? 0)),
    0
  )
  const free = await window.api.files.space(folder)
  if (ahead) return free - need > RESERVE
  if (free > need) return true
  const size = (bytes: number): string => formatSize(i18n.language, bytes)
  toast.add({
    type: 'error',
    title: i18n.t('save.no-space'),
    description: i18n.t('save.no-space-hint', { need: size(need), free: size(free) }),
    timeout: 0
  })
  return false
}

export async function saveFiles(
  item: CardItem,
  hash: string,
  files: { file: TorrFile; episode?: EpisodeRef }[],
  ahead = false
): Promise<void> {
  const folder = useSettings.getState().saveFolder || (await window.api.files.pickFolder())
  if (!folder) return
  const voices = useLibrary.getState().voices[cardKey(item)]
  const jobs = files
    .map(({ file, episode }): Job => ({
      id: saveId(hash, file),
      item,
      episode,
      hash,
      file,
      folder,
      main: isMain(item, { file, episode }, files),
      mix: mixOf(file, voices)
    }))
    .filter(({ id }) => !waits(id))
  if (!jobs.length || !(await fits(folder, jobs, ahead))) return
  const fresh = jobs.filter(({ id }) => !waits(id))
  useDownloads.setState((s) => ({
    queue: { ...s.queue, ...Object.fromEntries(fresh.map((job) => [job.id, job])) }
  }))
  useSaves.setState(
    Object.fromEntries(fresh.map(({ id }) => [id, { stage: 'queue', share: 0 } as const]))
  )
  void run()
}

/** Saves the episodes after the watched one from the torrent it was watched from */
async function saveAhead(key: string): Promise<void> {
  const { saveNext, saveFolder, offline, contentLanguage } = useSettings.getState()
  const { history, torrents } = useLibrary.getState()
  const entry = history[key]
  if (!saveNext || !saveFolder || offline || !entry?.episode) return
  const { item, episode, source } = entry
  const { seasons } = await client.fetchQuery(detailsQuery('tv', item.id, contentLanguage))
  const current = savedAs(source)?.hash ?? torrentOf(source)
  for (const next of episodesAfter(seasons, episode, saveNext)) {
    if (await downloadOf(item, next)) continue
    const season = torrents[seasonKey(item, next.season)]
    const hash = next.season === episode.season ? (current ?? season) : (season ?? current)
    const file = hash && findFile(await getFiles(hash), seasons, next)
    if (file) await saveFiles(item, hash, [{ file, episode: next }], true)
  }
}

let ahead: string | undefined

export function followSaves(queryClient: QueryClient): void {
  client = queryClient
  window.api.files.onProgress((id, share) => {
    if (useSaves.getState()[id]?.stage === 'file') report(id, { stage: 'file', share })
  })
  window.api.player.onProgress((key, position, duration) => {
    if (position / duration < 0.9 || ahead === key) return
    ahead = key
    saveAhead(key).catch((e) => console.warn('Следующие серии не скачались заранее:', e))
  })

  const { queue } = useDownloads.getState()
  useSaves.setState(
    Object.fromEntries(Object.keys(queue).map((id) => [id, { stage: 'paused', share: 0 } as const]))
  )
  if (!useSettings.getState().offline) retrySaves()
  keepImages()
}

/** Starts at once when the opened torrent leaves nothing to choose, otherwise its list stays open */
export async function saveOpened(item: CardItem): Promise<void> {
  const { hash, episode } = useWatching.getState().picking ?? {}
  if (!hash) return
  const files = await getFiles(hash)
  const [file] = files
  if (files.length > 1 || !file || file.audio?.length || file.subtitles?.length) return
  if (useWatching.getState().picking?.hash === hash) {
    await saveFiles(item, hash, [{ file, episode }])
  }
}
