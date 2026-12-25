import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { PlayResult } from '../../../shared/player'
import { addTorrent, getFiles, streamUrl } from '@renderer/api/torrserver'
import { CardItem } from '@renderer/components/home/Top'
import {
  isTorrentLink,
  matchEpisode,
  numberInName,
  plainStreamUrl,
  type TorrFile
} from '@renderer/lib/torrents'
import {
  absoluteNumber,
  cardKey,
  entryKey,
  isFinished,
  nextEpisode,
  type EpisodeRef,
  type Season
} from '@renderer/lib/watch'
import { saveEntry, seasonKey, setTorrent, useLibrary } from '@renderer/store/library'

export interface Picking {
  episode?: EpisodeRef
  hash?: string
  error?: Exclude<PlayResult, 'ok'> | 'torrserver'
}

export const titleOf = (item: CardItem, ep?: EpisodeRef): string =>
  ep ? `${item.title} S${ep.season}E${ep.episode}` : item.title

interface Watch {
  opening: boolean
  picking: Picking | null
  setPicking: (picking: Picking | null) => void
  watch: (episode?: EpisodeRef) => void
  open: (source: string, episode?: EpisodeRef) => Promise<void>
  openTorrent: (hash: string, episode?: EpisodeRef) => Promise<void>
  openFile: (hash: string, file: TorrFile, episode?: EpisodeRef) => Promise<void>
  openLink: (link: string, episode?: EpisodeRef) => Promise<void>
}

export function useWatch(item: CardItem, seasons: Season[]): Watch {
  const history = useLibrary((s) => s.history)
  const torrents = useLibrary((s) => s.torrents)
  const [opening, setOpening] = useState(false)
  const [picking, setPicking] = useState<Picking | null>(null)

  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => void (mounted.current = false)
  }, [])

  const play = async (url: string, episode?: EpisodeRef): Promise<void> => {
    const source = plainStreamUrl(url)
    const key = entryKey(item, episode)
    const saved = history[key]
    const position = saved && !isFinished(saved) ? saved.position : 0
    const result = await window.api.player.play({
      key,
      title: titleOf(item, episode),
      source,
      start: position
    })
    if (result === 'ok' || result === 'stalled') {
      saveEntry({ item, episode, source, position, duration: saved?.duration ?? 0 })
    }
    setPicking(result === 'ok' ? null : (p) => ({ ...p, episode, error: result }))
  }

  const playFile = (hash: string, file: TorrFile, episode?: EpisodeRef): Promise<void> => {
    setTorrent(item, hash, episode?.season)
    return play(streamUrl(hash, file), episode)
  }

  const playTorrent = async (
    hash: string,
    episode?: EpisodeRef,
    remembered = false
  ): Promise<void> => {
    const files = await getFiles(hash)
    if (!mounted.current) return
    if (!remembered && files.length > 1) {
      setPicking({ episode, hash })
      return
    }
    const file = episode
      ? matchEpisode(files, episode, absoluteNumber(seasons, episode))
      : files.length === 1
        ? files[0]
        : undefined
    if (!file && remembered && files.some((f) => numberInName(f.path))) {
      setPicking({ episode })
      return
    }
    if (file) await playFile(hash, file, episode)
    else setPicking({ episode, hash })
  }

  const busy = async (episode: EpisodeRef | undefined, job: () => Promise<void>): Promise<void> => {
    setOpening(true)
    try {
      await job()
    } catch (e) {
      console.error(e)
      setPicking({ episode, error: 'torrserver' })
    } finally {
      setOpening(false)
    }
  }

  const openTorrent = (hash: string, episode?: EpisodeRef): Promise<void> =>
    busy(episode, () => playTorrent(hash, episode))

  const openFile = (hash: string, file: TorrFile, episode?: EpisodeRef): Promise<void> =>
    busy(episode, () => playFile(hash, file, episode))

  const openLink = (link: string, episode?: EpisodeRef): Promise<void> =>
    busy(episode, async () => playTorrent((await addTorrent(link, item)).hash, episode))

  const open = (source: string, episode?: EpisodeRef): Promise<void> =>
    isTorrentLink(source) ? openLink(source, episode) : busy(episode, () => play(source, episode))

  const watch = (episode?: EpisodeRef): void => {
    const source = history[entryKey(item, episode)]?.source
    const hash = torrents[seasonKey(item, episode?.season)] ?? torrents[cardKey(item)]
    if (source) void open(source, episode)
    else if (hash) void busy(episode, () => playTorrent(hash, episode, true))
    else setPicking({ episode })
  }

  const onEnded = useEffectEvent((key: string) => {
    const ended = useLibrary.getState().history[key]
    if (!ended?.episode || cardKey(ended.item) !== cardKey(item)) return
    const next = nextEpisode(seasons, ended)
    if (next && entryKey(item, next) !== key) watch(next)
  })
  useEffect(() => window.api.player.onEnded((key) => onEnded(key)), [])

  return { opening, picking, setPicking, watch, open, openTorrent, openFile, openLink }
}
