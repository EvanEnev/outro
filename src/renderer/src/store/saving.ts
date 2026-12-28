import { create } from 'zustand'
import { getFiles } from '@renderer/api/torrserver'
import type { CardItem } from '@renderer/components/home/Top'
import { toast } from '@renderer/components/ui/toast'
import i18n from '@renderer/i18n'
import { fileName, type TorrFile } from '@renderer/lib/torrents'
import { cardKey, type EpisodeRef } from '@renderer/lib/watch'
import { useLibrary } from '@renderer/store/library'
import { DubError, dubOver, mediaOf, useWatching } from '@renderer/store/watching'
import type { DubProgress } from '../../../shared/files'

export interface Save {
  stage: 'queue' | DubProgress['stage'] | 'file'
  share: number
}

export const useSaves = create<Record<string, Save>>()(() => ({}))

export const saveId = (hash: string, file: TorrFile): string => `${hash}/${file.id}`

const controllers = new Map<string, AbortController>()

const waits = (id: string): boolean => id in useSaves.getState()

const forget = (id: string): void => {
  controllers.delete(id)
  useSaves.setState(
    (s) => Object.fromEntries(Object.entries(s).filter(([key]) => key !== id)),
    true
  )
}

const report = (id: string, save: Save): void => {
  if (waits(id)) useSaves.setState({ [id]: save })
}

export function cancelSaves(ids: string[]): void {
  for (const id of ids.filter(waits)) {
    controllers.get(id)?.abort()
    forget(id)
  }
}

export function followSaves(): void {
  window.api.files.onProgress((id, share) => report(id, { stage: 'file', share }))
}

let queue = Promise.resolve()

export async function saveFiles(
  item: CardItem,
  hash: string,
  files: { file: TorrFile; episode?: EpisodeRef }[]
): Promise<void> {
  const folder = await window.api.files.pickFolder()
  if (!folder) return
  const over = useLibrary.getState().voices[cardKey(item)]?.over
  const jobs = files
    .map(({ file, episode }) => ({
      id: saveId(hash, file),
      file,
      episode,
      media: mediaOf(item, hash, file)
    }))
    .filter(({ id }) => !waits(id))
  const signals = jobs.map(({ id }) => {
    const controller = new AbortController()
    controllers.set(id, controller)
    controller.signal.addEventListener('abort', () => void window.api.files.cancel(id))
    return controller.signal
  })
  useSaves.setState(
    Object.fromEntries(jobs.map(({ id }) => [id, { stage: 'queue', share: 0 } as const]))
  )

  // One at a time: TorrServer keeps a single cache for everything it reads
  queue = queue.then(async () => {
    const saved: string[] = []
    const errors: unknown[] = []
    for (const [i, { id, file, episode, media }] of jobs.entries()) {
      const signal = signals[i]
      if (signal.aborted) continue
      try {
        const track =
          over &&
          (await dubOver(item, over, media.source, episode, (now) => report(id, now), signal))
        if (signal.aborted) continue
        report(id, { stage: 'file', share: 0 })
        const { file: path, problem } = await window.api.files.save({
          id,
          folder,
          name: fileName(file.path),
          size: file.length,
          source: media.source,
          audio: track || media.audio,
          subtitles: media.subtitles
        })
        if (problem) throw new DubError(problem)
        if (path) saved.push(path)
      } catch (e) {
        if (signal.aborted) continue
        console.error(e)
        errors.push(e)
      }
      if (!signal.aborted) forget(id)
    }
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
    if (errors.length) {
      const [first] = errors
      toast.add({
        type: 'error',
        title: i18n.t('save.failed', { count: errors.length }),
        description: i18n.t(first instanceof DubError ? `player.${first.problem}` : 'save.hint'),
        timeout: 0
      })
    }
  })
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
