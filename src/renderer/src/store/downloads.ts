import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { streamUrl } from '@renderer/api/torrserver'
import type { CardItem } from '@renderer/components/home/Top'
import {
  plainStreamUrl,
  sameMix,
  saveId,
  torrentOf,
  type Mix,
  type TorrFile
} from '@renderer/lib/torrents'
import { cardKey, entryKey, type Download, type EpisodeRef } from '@renderer/lib/watch'
import type { ContentDetails, Episode } from '@renderer/pages/Details'
import { files } from '@renderer/store/files'
import { moveSources } from '@renderer/store/library'

/** Everything needed to go on with a save after the app was closed */
export interface Job extends Pick<Download, 'item' | 'episode' | 'hash' | 'mix' | 'main'> {
  id: string
  file: TorrFile
  folder: string
  /** Known once the save has started: the unfinished part lies next to it */
  target?: string
}

interface Downloads {
  /** By `saveId` */
  files: Record<string, Download>
  /** By `saveId`, in the order of saving */
  queue: Record<string, Job>
  /** What the title page shows without the network */
  details: Record<string, ContentDetails>
  episodes: Record<string, Episode[]>
}

export const useDownloads = create<Downloads>()(
  persist((): Downloads => ({ files: {}, queue: {}, details: {}, episodes: {} }), {
    name: 'downloads',
    storage: createJSONStorage(() => files)
  })
)

const onDisk = async (downloads: Download[]): Promise<string | undefined> =>
  downloads.length ? (await window.api.files.existing(downloads.map((d) => d.file)))[0] : undefined

/** The file may be deleted, or its disk unplugged */
export function downloadOf(item: CardItem, episode?: EpisodeRef): Promise<string | undefined> {
  const key = entryKey(item, episode)
  const saved = Object.values(useDownloads.getState().files)
  return onDisk(
    saved
      .filter((d) => d.main && entryKey(d.item, d.episode) === key)
      .sort((a, b) => b.savedAt - a.savedAt)
  )
}

/** The saved copy of this very file with the same dub and subtitles */
export function copyOf(hash: string, file: TorrFile, mix: Mix): Promise<string | undefined> {
  const saved = useDownloads.getState().files[saveId(hash, file)]
  return onDisk(saved && sameMix(saved.mix, mix) ? [saved] : [])
}

export const savedAs = (source: string): Download | undefined =>
  Object.values(useDownloads.getState().files).find((d) => d.file === source)

/** The torrent whose tracks are numbered the same way; merging a dub changes the numbers */
export function releaseOf(source: string): string | undefined {
  const saved = savedAs(source)
  return saved ? (sameMix(saved.mix, {}) ? saved.hash : undefined) : torrentOf(source)
}

export async function orKept<T>(request: Promise<T>, kept: () => T | undefined): Promise<T> {
  try {
    return await request
  } catch (e) {
    const known = kept()
    if (known === undefined) throw e
    return known
  }
}

/** Everything the pages of downloaded titles show, so that they look the same without the network */
export function keepImages(): void {
  const { files, details, episodes } = useDownloads.getState()
  const images = [
    ...Object.values(files).map((d) => d.item.poster),
    ...Object.values(details).flatMap((d) => [d.poster, d.background, d.logo]),
    ...Object.values(episodes).flatMap((season) => season.map((e) => e.still))
  ]
  window.api.files
    .keepImages([...new Set(images.filter((url) => url !== null))])
    .catch((e) => console.warn('Постеры не сохранились для просмотра без сети:', e))
}

/** Deletes the files from the disk; the ones that could not be deleted stay in the list */
export async function removeDownloads(downloads: Download[]): Promise<boolean> {
  const paths = downloads.map((d) => d.file)
  await window.api.files.remove(paths)
  const left = new Set(await window.api.files.existing(paths))
  const gone = new Set(paths.filter((path) => !left.has(path)))
  // From now on the same video comes from the torrent, with the same numbers of tracks
  moveSources(
    new Map(
      downloads
        .filter((d) => gone.has(d.file))
        .map((d) => [
          d.file,
          sameMix(d.mix, {}) ? plainStreamUrl(streamUrl(d.hash, { id: d.id, path: d.path })) : ''
        ])
    )
  )
  useDownloads.setState((s) => {
    const rest = Object.entries(s.files).filter(([, d]) => !gone.has(d.file))
    const titles = new Set(rest.map(([, d]) => cardKey(d.item)))
    const kept = <T>(pages: Record<string, T>): Record<string, T> =>
      Object.fromEntries(
        Object.entries(pages).filter(([key]) => titles.has(key.replace(/-s\d+$/, '')))
      )
    return {
      files: Object.fromEntries(rest),
      details: kept(s.details),
      episodes: kept(s.episodes)
    }
  })
  keepImages()
  return left.size === 0
}
