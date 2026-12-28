import type { CardItem } from '@renderer/components/home/Top'
import {
  bestStream,
  dubsOf,
  linksPath,
  parsePlayer,
  type Dub,
  type Video
} from '@renderer/lib/kodik'
import type { EpisodeRef } from '@renderer/lib/watch'
import { animeEpisode } from '@renderer/store/shikimoriSync'
import { KODIK_URL, YUMMY_URL } from '../../../shared/anime'

export const isKodik = (source: string): boolean => source.startsWith(`${KODIK_URL}/`)

async function load(url: string, opts?: RequestInit): Promise<string> {
  const { status, body } = await window.api.fetch(url, opts, 30_000)
  if (status !== 200) throw new Error(`${new URL(url).host}: HTTP ${status}`)
  return body
}

export async function getDubs(item: CardItem, episode?: EpisodeRef): Promise<Dub[]> {
  const wanted = await animeEpisode(item, episode)
  if (!wanted) return []
  const query = new URLSearchParams({ q: wanted.name, limit: '20' })
  const found: { anime_id: number; remote_ids?: { shikimori_id?: number } }[] = JSON.parse(
    await load(`${YUMMY_URL}/api/search?${query}`)
  ).response
  const anime = found.find((a) => a.remote_ids?.shikimori_id === wanted.anime)
  if (!anime) return []
  const videos: Video[] = JSON.parse(
    await load(`${YUMMY_URL}/api/anime/${anime.anime_id}/videos`)
  ).response
  return dubsOf(videos, wanted.number, KODIK_URL)
}

/**
 * The link works for about a day, so it is asked for anew every time.
 * Only the sound is needed: 128 kbit/s here, 192 in 720p, but that is twice as much to load
 */
export async function kodikStream(page: string): Promise<string> {
  const { script, form } = parsePlayer(await load(page))
  const path = linksPath(await load(KODIK_URL + script))
  const answer = await load(KODIK_URL + path, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(form).toString()
  })
  return bestStream(JSON.parse(answer).links ?? {}, 480)
}
