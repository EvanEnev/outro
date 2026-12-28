import { VIDEO_EXTENSIONS } from '../../../shared/player'
import type { CardItem } from '@renderer/components/home/Top'
import { fileName, withTracks, type TorrFile } from '@renderer/lib/torrents'
import { useSettings } from '@renderer/store/settings'

export interface Torrent {
  hash: string
  title: string
  name?: string
  torrent_size?: number
  file_stats?: TorrFile[]
  download_speed?: number
  connected_seeders?: number
  preloaded_bytes?: number
  preload_size?: number
}

const VIDEO = new RegExp(`\\.(${VIDEO_EXTENSIONS.join('|')})$`, 'i')

const url = (path: string): string => new URL(path, useSettings.getState().torrServer).href

const post = (body: object): ReturnType<typeof window.api.fetch> =>
  window.api.fetch(url('/torrents'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  })

async function request(body: object): Promise<string> {
  const res = await post(body)
  if (res.status !== 200) throw new Error(`TorrServer: HTTP ${res.status}`)
  return res.body
}

export interface ServerCheck {
  version?: string
  problem?: 'offline' | 'foreign' | 'moved' | 'certificate' | 'password'
  address?: string
}

async function echo(server: string): Promise<ServerCheck> {
  try {
    const { status, headers, body } = await window.api.fetch(
      new URL('/echo', server).href,
      { redirect: 'manual' },
      5000
    )
    if (headers.location) {
      return { problem: 'moved', address: new URL(headers.location, server).origin }
    }
    if (status === 401) return { problem: 'password' }
    return status === 200 && /^\S+\s*$/.test(body) ? { version: body } : { problem: 'foreign' }
  } catch (e) {
    return { problem: String(e).includes('CERT') ? 'certificate' : 'offline' }
  }
}

export async function checkServer(): Promise<ServerCheck> {
  const { torrServer } = useSettings.getState()
  const here = await echo(torrServer)
  if (here.problem === 'certificate' || here.problem === 'password') return here
  if (here.version) {
    const res = await post({ action: 'list' }).catch(() => null)
    if (res?.status === 401) return { problem: 'password' }
    if (!res) return { problem: 'offline' }
    return /^\s*\[/.test(res.body) ? here : { problem: 'foreign' }
  }
  const swapped = torrServer.replace(/^https?/, (p) => (p === 'http' ? 'https' : 'http'))
  let silent = here.problem === 'offline'
  for (const address of [swapped, here.address]) {
    if (!address) continue
    const there = await echo(address)
    if (there.problem === 'certificate') return there
    if (there.version || there.problem === 'password') return { problem: 'moved', address }
    silent &&= there.problem === 'offline'
  }
  return { problem: silent ? 'offline' : 'foreign' }
}

export const listTorrents = async (): Promise<Torrent[]> =>
  JSON.parse(await request({ action: 'list' }))

export const addTorrent = (link: string, item: CardItem): Promise<{ hash: string }> =>
  window.api.addTorrent(link, {
    title: item.title,
    poster: item.poster ?? '',
    category: item.type
  })

export const removeTorrent = (hash: string): Promise<string> => request({ action: 'rem', hash })

export const getTorrent = async (hash: string): Promise<Torrent> =>
  JSON.parse(await request({ action: 'get', hash }))

export async function getFiles(hash: string): Promise<TorrFile[]> {
  for (let i = 0; i < 60; i++) {
    const { file_stats: files } = await getTorrent(hash)
    if (files?.length) return withTracks(files, (path) => VIDEO.test(path))
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
  throw new Error('TorrServer: раздача не отдала список файлов')
}

export const streamUrl = (hash: string, file: Pick<TorrFile, 'id' | 'path'>): string =>
  url(`/stream/${encodeURIComponent(fileName(file.path))}?link=${hash}&index=${file.id}&play`)
