import type { EpisodeRef, Season } from '@renderer/lib/watch'

export const STATUSES = [
  'planned',
  'watching',
  'rewatching',
  'completed',
  'on_hold',
  'dropped'
] as const
export type Status = (typeof STATUSES)[number]

export interface Anime {
  id: number
  name: string
  titles: string[]
  franchise: string | null
  kind: string
  start: string | null
  episodes: number
  aired: number
}

export interface Rate {
  id: number
  status: Status
  episodes: number
  score: number
  target_id: number
  updated_at: string
}

export interface AnimePart {
  anime: Anime
  offset: number
}

export const SEASONS = ['winter', 'spring', 'summer', 'fall'] as const

export function period(
  season?: string,
  year?: string,
  now = new Date().getFullYear()
): string | undefined {
  if (!season) return year
  const years = year ? [year] : Array.from({ length: now + 3 - 1960 }, (_, i) => now + 3 - i)
  return years.map((y) => `${season}_${y}`).join()
}

const plain = (title: string): string => title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

const similar = (a: string, b: string): boolean =>
  a === b || (Math.min(a.length, b.length) > 3 && (a.includes(b) || b.includes(a)))

export function cardTitles({ titles }: Anime): string[] {
  const season =
    /\s*(第\s*\d+\s*(期|クール)|\d+(st|nd|rd|th) season|(season|part|сезон|часть) \d+)/gi
  const short = titles.map((t) => t.replace(season, '').replace(/\s+(\d|[ivⅠ-Ⅹ]+)$/i, ''))
  return [...new Set([...titles, ...short])]
}

export function ownAnime(found: Anime[], titles: string[]): Anime[] {
  const wanted = titles.map(plain).filter(Boolean)
  const same = found.filter((a) =>
    a.titles.some((title) => plain(title) && wanted.some((w) => similar(plain(title), w)))
  )
  const franchises = new Set(same.map((a) => a.franchise).filter(Boolean))
  return found.filter((a) => same.includes(a) || franchises.has(a.franchise))
}

const DAY = 24 * 60 * 60 * 1000
const MAX_SHIFT = { tv: 45 * DAY, movie: 180 * DAY }
const CLIPS = ['music', 'pv', 'cm']

export function animeByDate(
  anime: Anime[],
  type: 'movie' | 'tv',
  start?: string | null
): Anime | undefined {
  if (!start) return undefined
  const shift = (a: Anime): number => Math.abs(Date.parse(a.start ?? '') - Date.parse(start))
  return anime
    .filter((a) => (a.kind === 'movie') === (type === 'movie') && !CLIPS.includes(a.kind))
    .filter((a) => shift(a) < MAX_SHIFT[type])
    .sort((a, b) => Number(b.kind === 'tv') - Number(a.kind === 'tv') || shift(a) - shift(b))[0]
}

export function animeParts(
  anime: Anime[],
  seasons: Season[],
  season: Season,
  airDates: (string | null)[] = []
): AnimePart[] {
  const regular = seasons.filter((s) => s.number > 0)
  if (!regular.includes(season)) return []

  const whole = animeByDate(anime, 'tv', regular[0].start)
  if (whole && regular.length > 1) {
    const size = whole.episodes || whole.aired
    if (size >= regular[0].episodes + regular[1].episodes) {
      const before = regular.slice(0, regular.indexOf(season))
      return [{ anime: whole, offset: 0 - before.reduce((sum, s) => sum + s.episodes, 0) }]
    }
  }

  const parts: AnimePart[] = []
  let offset = 0
  while (offset < season.episodes) {
    const found = animeByDate(anime, 'tv', offset ? airDates[offset] : season.start)
    if (!found || parts.some((p) => p.anime.id === found.id)) break
    parts.push({ anime: found, offset })
    if (!found.episodes) break
    offset += found.episodes
  }
  return parts
}

export const partWith = (parts: AnimePart[], index: number): AnimePart | undefined =>
  parts.find(
    ({ anime, offset }) => index > offset && (!anime.episodes || index <= offset + anime.episodes)
  )

export interface AnimeLink {
  anime: Anime
  episodes: Map<number, EpisodeRef | undefined>
}

export function seasonOf({ episodes }: AnimeLink): number | undefined {
  const seasons = new Set([...episodes.values()].map((episode) => episode?.season))
  return seasons.size === 1 ? [...seasons][0] : undefined
}

export function linkEpisodes(seasons: [Season, AnimePart[]][]): AnimeLink[] {
  const links = new Map<number, AnimeLink>()
  for (const [season, parts] of seasons) {
    for (let index = 1; index <= season.episodes; index++) {
      const part = partWith(parts, index)
      if (!part) continue
      const link = links.get(part.anime.id) ?? { anime: part.anime, episodes: new Map() }
      links.set(part.anime.id, link)
      const episode = season.first + index - 1
      link.episodes.set(index - part.offset, { season: season.number, episode })
    }
  }
  return [...links.values()]
}

const ALL = 100_000
export const progress = ({ status, episodes }: Rate): number =>
  status === 'completed' ? ALL : status === 'planned' && !episodes ? -1 : episodes

export function scoreToSend(
  own: number | undefined,
  theirs: number,
  sent: number | undefined,
  alone: boolean
): number | undefined {
  const next = own ?? 0
  const free = theirs === 0 || theirs === sent || (alone && own !== undefined && own !== sent)
  return next !== theirs && free ? next : undefined
}

export interface Synced {
  remote: number
  local: number
}

export interface Merge {
  pull: { upTo: number; exact: boolean } | null
  push: Pick<Rate, 'status' | 'episodes'> | null
}

export function merge(
  rate: Rate | null,
  seen: Synced | undefined,
  local: number,
  total: number,
  again = 0
): Merge {
  if (rate?.status === 'rewatching') {
    const status = total > 0 && again >= total ? 'completed' : 'rewatching'
    return {
      pull: seen ? null : { upTo: ALL, exact: false },
      push: again > rate.episodes ? { status, episodes: again } : null
    }
  }

  const before = seen?.local ?? -1
  const remote = rate ? progress(rate) : (seen?.remote ?? -1)
  const theirs = rate !== null && remote !== seen?.remote
  const grew = local > before && local > remote
  const shrank = local < before && local < remote && !theirs
  const status = local < 0 ? 'planned' : total > 0 && local >= total ? 'completed' : 'watching'
  return {
    pull: theirs ? { upTo: remote, exact: local === before } : null,
    push: grew || shrank ? { status, episodes: Math.max(local, 0) } : null
  }
}
