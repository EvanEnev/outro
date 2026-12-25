import type { QueryClient } from '@tanstack/react-query'
import { create } from 'zustand'
import { addTorrent, getFiles, streamUrl } from '@renderer/api/torrserver'
import type { CardItem } from '@renderer/components/home/Top'
import { detailsQuery } from '@renderer/hooks/useDetails'
import {
  chosenTracks,
  isTorrentLink,
  matchEpisode,
  numberInName,
  plainStreamUrl,
  torrentOf,
  type TorrFile
} from '@renderer/lib/torrents'
import {
  absoluteNumber,
  cardKey,
  entryKey,
  isFinished,
  lastEntry,
  nextEpisode,
  type EpisodeRef,
  type Season,
  type WatchEntry
} from '@renderer/lib/watch'
import { saveEntry, seasonKey, setProgress, setTorrent, useLibrary } from '@renderer/store/library'
import { useSettings } from '@renderer/store/settings'
import { animeEpisode } from '@renderer/store/shikimoriSync'
import type { PlayResult } from '../../../shared/player'

export interface Picking {
  episode?: EpisodeRef
  hash?: string
  error?: Exclude<PlayResult, 'ok'> | 'torrserver'
}

interface Watching {
  page: string | null
  opening: string | null
  picking: Picking | null
  loading: { card: string; key: string; hash: string } | null
}

export const useWatching = create<Watching>()(() => ({
  page: null,
  opening: null,
  picking: null,
  loading: null
}))

export const titleOf = (item: CardItem, ep?: EpisodeRef): string =>
  ep ? `${item.title} S${ep.season}E${ep.episode}` : item.title

type Media = Pick<WatchEntry, 'source' | 'audio' | 'subtitles'>

const mediaOf = (item: CardItem, hash: string, file: TorrFile): Media => {
  const { audio, subtitles } = chosenTracks(file, useLibrary.getState().voices[cardKey(item)])
  return {
    source: streamUrl(hash, file),
    audio: audio && plainStreamUrl(streamUrl(hash, audio)),
    subtitles: subtitles && plainStreamUrl(streamUrl(hash, subtitles))
  }
}

const findFile = (
  files: TorrFile[],
  seasons: Season[],
  episode?: EpisodeRef
): TorrFile | undefined => {
  if (episode) return matchEpisode(files, episode, absoluteNumber(seasons, episode))
  return files.length === 1 ? files[0] : undefined
}

function remembered(item: CardItem, episode?: EpisodeRef): { media?: Media; hash?: string } {
  const { history, torrents } = useLibrary.getState()
  const entry = history[entryKey(item, episode)]
  return {
    media: entry?.source ? entry : undefined,
    hash: torrents[seasonKey(item, episode?.season)] ?? torrents[cardKey(item)]
  }
}

export interface Watcher {
  watch: (episode?: EpisodeRef) => void
  open: (source: string, episode?: EpisodeRef) => Promise<void>
  openTorrent: (hash: string, episode?: EpisodeRef) => Promise<void>
  openFile: (hash: string, file: TorrFile, episode?: EpisodeRef) => Promise<void>
  openLink: (link: string, episode?: EpisodeRef) => Promise<void>
}

export function watcher(item: CardItem, seasons: Season[], anywhere = false): Watcher {
  const card = cardKey(item)
  const here = (): boolean => useWatching.getState().page === card
  const show = (picking: Picking | null): void => {
    if (here()) useWatching.setState({ picking })
  }

  const load = (hash: string | undefined, episode?: EpisodeRef): void => {
    const loading = hash ? { card, key: entryKey(item, episode), hash } : null
    useWatching.setState({ loading })
    setTimeout(
      () => useWatching.setState((s) => (s.loading === loading ? { loading: null } : s)),
      60_000
    )
  }

  const play = async (media: Media, episode?: EpisodeRef): Promise<void> => {
    const source = plainStreamUrl(media.source)
    const { audio, subtitles } = media
    const { history, voices } = useLibrary.getState()
    const hash = torrentOf(source)
    const key = entryKey(item, episode)
    const saved = history[key]
    const last = lastEntry(history, item)
    const tracks = hash && last && torrentOf(last.source) === hash ? last.tracks : undefined
    const start = saved && !isFinished(saved) ? saved.position : 0
    const intro = voices[card]?.intros ? undefined : animeEpisode(item, episode)
    load(hash, episode)
    const title = titleOf(item, episode)
    const result = await window.api.player.play({
      key,
      title,
      source,
      start,
      audio,
      subtitles,
      tracks: audio || subtitles ? undefined : tracks
    })
    if (result === 'ok' || result === 'stalled') {
      const duration = saved?.duration ?? 0
      saveEntry({ item, episode, source, audio, subtitles, tracks, position: start, duration })
      void intro?.then(
        (found) => found && window.api.player.skipIntros(key, found.anime, found.number),
        (e) => console.warn('AniSkip: серия не определилась', e)
      )
    } else load(undefined)
    show(result === 'ok' ? null : { ...useWatching.getState().picking, episode, error: result })
  }

  const playFile = (hash: string, file: TorrFile, episode?: EpisodeRef): Promise<void> => {
    setTorrent(item, hash, episode?.season)
    return play(mediaOf(item, hash, file), episode)
  }

  const playTorrent = async (hash: string, episode?: EpisodeRef, known = false): Promise<void> => {
    load(hash, episode)
    const files = await getFiles(hash)
    if (!anywhere && !here()) return load(undefined)
    const ask = (picking: Picking): void => {
      load(undefined)
      show(picking)
    }
    const single = files.length === 1 && !files[0].audio?.length && !files[0].subtitles?.length
    if (!known && !single && files.length) return ask({ episode, hash })
    const file = findFile(files, seasons, episode)
    if (file) return playFile(hash, file, episode)
    ask(known && files.some((f) => numberInName(f.path)) ? { episode } : { episode, hash })
  }

  const busy = async (episode: EpisodeRef | undefined, job: () => Promise<void>): Promise<void> => {
    useWatching.setState({ opening: card })
    try {
      await job()
    } catch (e) {
      console.error(e)
      load(undefined)
      show({ episode, error: 'torrserver' })
    } finally {
      useWatching.setState((s) => (s.opening === card ? { opening: null } : s))
    }
  }

  const openTorrent = (hash: string, episode?: EpisodeRef): Promise<void> =>
    busy(episode, () => playTorrent(hash, episode))

  const openFile = (hash: string, file: TorrFile, episode?: EpisodeRef): Promise<void> =>
    busy(episode, () => playFile(hash, file, episode))

  const openLink = (link: string, episode?: EpisodeRef): Promise<void> =>
    busy(episode, async () => playTorrent((await addTorrent(link, item)).hash, episode))

  const open = (source: string, episode?: EpisodeRef): Promise<void> =>
    isTorrentLink(source)
      ? openLink(source, episode)
      : busy(episode, () => play({ source }, episode))

  const watch = (episode?: EpisodeRef): void => {
    const { media, hash } = remembered(item, episode)
    if (media) void busy(episode, () => play(media, episode))
    else if (hash) void busy(episode, () => playTorrent(hash, episode, true))
    else show({ episode })
  }

  return { watch, open, openTorrent, openFile, openLink }
}

interface UpNext {
  item: CardItem
  seasons: Season[]
  episode: EpisodeRef
}

async function upNext(client: QueryClient, key: string): Promise<UpNext | undefined> {
  const { autoNext, contentLanguage } = useSettings.getState()
  const entry = useLibrary.getState().history[key]
  if (!autoNext || !entry?.episode) return undefined
  const { item } = entry
  const { seasons } = await client.fetchQuery(detailsQuery('tv', item.id, contentLanguage))
  const episode = nextEpisode(seasons, entry)
  return episode && entryKey(item, episode) !== key ? { item, seasons, episode } : undefined
}

async function preload({ item, seasons, episode }: UpNext): Promise<void> {
  const { media, hash } = remembered(item, episode)
  let source = media?.source
  if (!source && hash) {
    const file = findFile(await getFiles(hash), seasons, episode)
    source = file && plainStreamUrl(streamUrl(hash, file))
  }
  if (!source || !torrentOf(source)) return
  await window.api.fetch(source.replace(/&play$/, '&preload'), undefined, 120_000)
}

let preloaded: string | undefined

export function followPlayer(client: QueryClient): void {
  window.api.player.onProgress((key, position, duration, tracks) => {
    setProgress(key, position, duration, tracks)
    useWatching.setState((s) => (s.loading?.key === key ? { loading: null } : s))
    if (position / duration < 0.9 || preloaded === key) return
    preloaded = key
    void upNext(client, key)
      .then((next) => next && preload(next))
      .catch((e) => console.warn('Следующая серия не загрузилась заранее:', e))
  })

  window.api.player.onEnded((key) => {
    void upNext(client, key)
      .then((next) => next && watcher(next.item, next.seasons, true).watch(next.episode))
      .catch((e) => console.warn('Следующая серия не открылась:', e))
  })
}
