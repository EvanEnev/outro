import type { EpisodeRef, Season } from '@renderer/lib/watch'

interface Named {
  id: number
  path: string
}

export interface Track extends Named {
  label: string
}

export interface TorrFile extends Named {
  length: number
  audio?: Track[]
  subtitles?: Track[]
}

/** `over` is a Kodik dub laid over the video of a torrent */
export type Voices = Partial<Record<'audio' | 'subtitles' | 'over', string>> & {
  intros?: boolean
}

export function serverAddress(text: string): string | undefined {
  const url = text.includes('://') ? text : `https://${text}`
  return /^https?:\/\/[^/\s]\S*$/i.test(url) && URL.canParse(url) ? new URL(url).origin : undefined
}

export const fileName = (path: string): string => path.split('/').pop() ?? path

export const torrentOf = (source: string): string | undefined =>
  /\/stream\/.*[?&]link=([\da-f]{40})/i.exec(source)?.[1]

export const isTorrentLink = (link: string): boolean =>
  /^magnet:/i.test(link) || /^https?:[^?]+\.torrent(\?|$)/i.test(link)

export const plainStreamUrl = (url: string): string =>
  url.replace(/(?<=\/stream\/)[^?]*(?=\?link=)/, (name) =>
    name.replace(/(%[\dA-F]{2}|[^\w.-])+/gi, '_')
  )

const EXTRAS =
  /(?<![\p{L}\d])(?:nc(?:op|ed)|op|ed|ova|oad|sp|specials?|extras?|bonus|sample|trailer|pv|cm|menu)[\s._-]*\d*(?![\p{L}\d])/iu

const NUMBERED = /s0*(\d{1,2})[\s._-]*e0*(\d{1,4})(?!\d)|(?<!\d)0*(\d{1,2})x0*(\d{1,3})(?!\d)/i
const SEASON =
  /(?<!\p{L})(?:s|season|сезон|tv|тв)[\s._-]*0*(\d{1,2})(?!\d)|(?<!\d)0*(\d{1,2})(?:st|nd|rd|th)?[\s._-]*(?:season|сезон)/iu
const EPISODE =
  /(?<!\p{L})(?:e|ep|episode|серия)[\s._-]*0*(\d{1,3})(?!\d)|(?<!\d)0*(\d{1,3})[\s._-]*серия|^[^\p{L}\d]*0*(\d{1,3})(?!\d)|[\s_]-[\s_]*0*(\d{1,4})(?:v\d)?(?![\d\p{L}])|\[0*(\d{1,3})(?:v\d)?\]|[\s_]0*(\d{1,3})\.\w+$/iu

const firstNumber = (m: RegExpExecArray | null): number | undefined => {
  const digits = m?.slice(1).find(Boolean)
  return digits === undefined ? undefined : Number(digits)
}

export function numberInName(path: string): EpisodeRef | undefined {
  const m = NUMBERED.exec(fileName(path))
  return m ? { season: Number(m[1] ?? m[3]), episode: Number(m[2] ?? m[4]) } : undefined
}

function looseNumber(path: string): { season?: number; episode: number } | undefined {
  const episode = EXTRAS.test(path) ? undefined : firstNumber(EPISODE.exec(fileName(path)))
  return episode === undefined ? undefined : { season: firstNumber(SEASON.exec(path)), episode }
}

const KINDS = {
  audio: /\.(mka|ac3|eac3|dts|aac|flac)$/i,
  subtitles: /\.(ass|ssa|srt|vtt|sup)$/i
}

const folder = (path: string): string => path.split('/').at(-2) ?? ''

function tracksOf(files: Named[], video: Named, kind: RegExp): Track[] {
  const stem = fileName(video.path).replace(/\.\w+$/, '')
  const number = numberInName(video.path) ?? looseNumber(video.path)
  const found = new Map<string, Track>()
  for (const { id, path } of files) {
    if (!kind.test(path)) continue
    const name = fileName(path)
    const rest = name.startsWith(stem) ? name.slice(stem.length) : undefined
    const beside = rest !== undefined && !/^[\p{L}\d]/u.test(rest)
    const own = numberInName(path) ?? looseNumber(path)
    const same = number && own?.episode === number.episode && own.season === number.season
    if (!beside && !same) continue
    const suffix = beside ? rest.replace(/\.\w+$/, '') : ''
    const place = folder(path) === folder(video.path) ? '' : folder(path)
    const label = `${place} ${suffix}`.replace(/[\s._[\]()]+/g, ' ').trim()
    if (!found.has(label)) found.set(label, { id, path, label })
  }
  return [...found.values()]
}

export const withTracks = (files: TorrFile[], isVideo: (path: string) => boolean): TorrFile[] =>
  files
    .filter((f) => isVideo(f.path))
    .map((video) => ({
      ...video,
      audio: tracksOf(files, video, KINDS.audio),
      subtitles: tracksOf(files, video, KINDS.subtitles)
    }))

export const chosenTracks = (
  { audio, subtitles }: TorrFile,
  voices: Voices = {}
): { audio?: Track; subtitles?: Track } => ({
  audio: audio?.find((t) => t.label === voices.audio),
  subtitles: subtitles?.find((t) => t.label === voices.subtitles)
})

export const saveId = (hash: string, file: { id: number }): string => `${hash}/${file.id}`

/** The chosen dub and subtitles that get merged into a saved file */
export type Mix = Pick<Voices, 'audio' | 'subtitles' | 'over'>

export function mixOf(file: TorrFile, voices: Voices = {}): Mix {
  const { audio, subtitles } = chosenTracks(file, voices)
  const { over } = voices
  return { over, audio: over ? undefined : audio?.label, subtitles: subtitles?.label }
}

export const sameMix = (a: Mix, b: Mix): boolean =>
  a.over === b.over && a.audio === b.audio && a.subtitles === b.subtitles

export function matchEpisode(
  files: TorrFile[],
  { season, episode }: EpisodeRef,
  absolute = season === 1 ? episode : undefined
): TorrFile | undefined {
  const numbered = files.flatMap((file) => {
    const ref = numberInName(file.path)
    return ref ? [{ file, ...ref }] : []
  })
  if (numbered.length) {
    const at = (s: number, e?: number): TorrFile | undefined =>
      numbered
        .filter((n) => n.season === s && n.episode === e)
        .map((n) => n.file)
        .sort((a, b) => b.length - a.length)[0]
    return at(season, episode) ?? at(1, absolute)
  }

  const found = files.filter((f) => {
    const n = looseNumber(f.path)
    if (!n) return false
    return n.season === undefined
      ? n.episode === absolute
      : n.season === season && n.episode === episode
  })
  return found.length === 1 ? found[0] : undefined
}

export function episodesIn(
  files: TorrFile[],
  seasons: Season[],
  trusted: boolean
): Map<number, EpisodeRef> {
  const numbered = files.some((f) => numberInName(f.path))
  const found = new Map<number, EpisodeRef>()
  for (const { id, path } of files) {
    const n = numbered ? numberInName(path) : looseNumber(path)
    if (!n || (n.season === undefined && !trusted)) continue
    let before = 0
    for (const { number, first, episodes } of seasons.filter((s) => s.number > 0)) {
      const inSeason = n.season === number && n.episode >= first && n.episode < first + episodes
      const through = (n.season ?? 1) === 1 && n.episode > before && n.episode <= before + episodes
      if (inSeason || through) {
        const episode = inSeason ? n.episode : n.episode - before + first - 1
        found.set(id, { season: number, episode })
        break
      }
      before += episodes
    }
  }
  return found
}

const READABLE = /^[\p{Script=Latin}\p{Script=Cyrillic}\P{L}]+$/u

const withoutAccents = (title: string): string =>
  title
    .normalize('NFD')
    .replace(/(\p{Script=Latin})\p{M}+/gu, '$1')
    .normalize('NFC')

export const uniqueTitles = (titles: (string | null | undefined)[]): string[] => {
  const unique = new Map<string, string>()
  for (const title of titles) {
    const plain = title && withoutAccents(title)
    if (plain && !unique.has(plain.toLowerCase())) unique.set(plain.toLowerCase(), plain)
  }
  return [...unique.values()]
}

export const searchTitles = (title: string, original: string, english?: string): string[] =>
  uniqueTitles([READABLE.test(original) ? original : english, title])
