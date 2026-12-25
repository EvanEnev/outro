import { net } from 'electron'

export type Interval = [from: number, to: number]

interface Found {
  interval: { startTime: number; endTime: number }
  episodeLength: number
}

const SAME_CUT = 5

export async function getSkips(
  anime: number,
  episode: number,
  duration: number
): Promise<Interval[]> {
  const url = `https://api.aniskip.com/v2/skip-times/${anime}/${episode}?types=op&types=ed&episodeLength=${duration}`
  const res = await net.fetch(url, { signal: AbortSignal.timeout(10_000) })
  if (res.status === 404) return []
  if (!res.ok) throw new Error(`AniSkip: HTTP ${res.status}`)
  const { results } = (await res.json()) as { results: Found[] }
  return results
    .filter(({ episodeLength }) => Math.abs(episodeLength - duration) < SAME_CUT)
    .map(({ interval }) => [interval.startTime, interval.endTime])
}
