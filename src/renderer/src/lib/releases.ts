export interface ReleaseInfo {
  quality?: number
  source?: string
  hdr: boolean
  hevc: boolean
  voices: string[]
  seasons: number[]
  episodes?: { first: number; last: number; total?: number }
}

export interface Release extends ReleaseInfo {
  title: string
  link: string
  size: number
  seeders: number
  tracker: string
}

const word = (pattern: string, flags = 'iu'): RegExp =>
  new RegExp(`(?<![\\p{L}\\d])(?:${pattern})(?![\\p{L}\\d])`, flags)

const SOURCES: [string, RegExp][] = [
  ['CAM', word('cam(?:rip)?|hdcam|telesync|ts(?:rip)?|hdts|telecine|экранка')],
  ['Remux', word('(?:bd|uhd|blu-?ray|web)?[ .-]*remux')],
  ['WEB-DL', word('web-?dl')],
  ['WEBRip', word('web-?(?:dl-?)?rip|web')],
  ['BDRip', word('(?:bd|br|uhd ?bd)-?rip')],
  ['Blu-ray', word('blu-?ray|bdmv|bd')],
  ['HDTV', word('hdtv(?:-?rip)?|(?:sat|ip-?tv|tv|dvb)-?rip')],
  ['HDRip', word('hd-?rip')],
  ['DVD', word('dvd(?:-?rip|-?r|[59])?')]
]

export const qualityName = (quality?: number): string | undefined =>
  quality === 2160 ? '4K' : quality ? `${quality}p` : undefined

export const VOICE_KINDS = ['dub', 'multi', 'duo', 'solo', 'sub']

const code = (codes: string, letters = ''): RegExp =>
  new RegExp(
    `(?<![\\p{L}\\d])(?:${codes})(?![\\p{L}\\d])` +
      (letters && `|[|,]\\s*(?:${letters})(?=\\s*(?:[|,(]|$))`),
    'u'
  )

const VOICES: [string, ...RegExp[]][] = [
  ['dub', word('дубл[а-я]*|dub'), code('ДБ', 'D')],
  ['multi', word('многоголос[а-я]*|mvo'), code('ПМ|ЛМ', 'P|L')],
  ['duo', word('двухголос[а-я]*|dvo'), code('ПД|ЛД', 'P2|L2')],
  ['solo', word('одноголос[а-я]*|авторск[а-я]*|avo'), code('VO|АП|ЛО|ПО', 'A|L1|P1')],
  ['sub', word('sub(?:s|bed|title[sd]?)?|субтитр[а-я]*'), code('СТ')],
  ['Amanogawa', word('amanogawa')],
  ['AlexFilm', word('alex ?film')],
  ['Amedia', word('amedia|амедиа')],
  ['AniBaza', word('anibaza')],
  ['AniDUB', word('anidub(?:\\.com)?')],
  ['AniLibria', word('anilib(?:ria|erty)(?:\\.tv)?')],
  ['AniPlague', word('aniplague')],
  ['AniStar', word('anistar')],
  ['BaibaKo', word('baibako(?:tv)?')],
  ['ColdFilm', word('cold ?film')],
  ['DEEP', word('deep')],
  ['Dream Cast', word('dream ?cast')],
  ['Dragon Money', word('dragon ?money(?: studio)?')],
  ['FoxCrime', word('fox ?crime')],
  ['Good People', word('good ?people')],
  ['HDRezka', word('hd ?rezka(?: studio)?')],
  ['IdeaFilm', word('idea ?film')],
  ['JAM', word('jam(?: ?club)?')],
  ['Jaskier', word('jaskier')],
  ['LE-Production', word('le-?production')],
  ['LineFilm', word('line ?film')],
  ['LostFilm', word('lost ?film(?:\\.tv)?')],
  ['NewComers', word('new ?comers')],
  ['NewStudio', word('new ?studio')],
  ['Red Head Sound', word('red ?head ?sound|rhs')],
  ['RuDub', word('rudub')],
  ['Selena', word('selena(?: international)?')],
  ['SHIZA', word('shiza(?: project)?')],
  ['StudioBand', word('studio ?band|студийная банда')],
  ['TVShows', word('tv ?shows')],
  ['Ultradox', word('ultradox')],
  ['ViruseProject', word('viruse ?project')],
  ['Кубик в Кубе', word('кубик в кубе|qube')],
  ['Кураж-Бамбей', word('кураж[- ]?бамбей|kuraj-?bambey')],
  ['Невафильм', word('невафильм|nevafilm')],
  ['Пучков', word('пучков|гоблин')],
  ['Визгунов', word('визгунов')],
  ['Гаврилов', word('гаврилов')],
  ['Гланц', word('гланц')],
  ['Живов', word('живов')],
  ['Королёва', word('корол[её]ва')],
  ['Михалёв', word('михал[её]в')],
  ['Сербин', word('сербин')]
]

const RANGE = '0*(\\d{1,2})(?:\\s*[-–]\\s*(?:s|с)?0*(\\d{1,2}))?'
// In "Season 2 - 05" and "S2 - 05" the second number is an episode
const CLOSE_RANGE = '0*(\\d{1,2})(?:(?:[-–]|\\s*[-–]\\s*[sс])0*(\\d{1,2}))?'
const SEASONS = [
  word(`${RANGE}(?:st|nd|rd|th|-?[йяе])?\\s*(?:сезон[а-яі]*|seasons?)`),
  word(`(?:сезони|сезоны|seasons)\\s*:?\\s*${RANGE}`),
  word(`(?:сезон|season)\\s*:?\\s*${CLOSE_RANGE}`),
  word(`(?:тв|tv)[- ]?${CLOSE_RANGE}`),
  /(?<![\p{L}\d])s0*(\d{1,2})(?:(?:-s?|\s*-\s*s)0*(\d{1,2}))?(?=$|[^\p{L}\d]|e\d)/iu,
  /(?<!\d)0*(\d{1,2})[xх]\d{1,3}(?!\d)/iu
]

const SEASON_LIST =
  /(?<![\p{L}\d])(?:s|seasons? ?)\d{1,2}(?:\s?\+\s?(?:s|season ?)?\d{1,2}(?![\p{L}\d]))+/iu

function seasonsOf(title: string): number[] {
  const list = SEASON_LIST.exec(title)?.[0].match(/\d+/g)
  if (list) return list.map(Number)
  for (const pattern of SEASONS) {
    const m = pattern.exec(title)
    if (!m) continue
    const from = Number(m[1])
    const to = Math.max(from, Number(m[2] ?? from))
    return Array.from({ length: to - from + 1 }, (_, i) => from + i)
  }
  return []
}

const EPISODES =
  /(?<![\d+])0*(\d{1,4})(?:\s*[-–]\s*0*(\d{1,4}))?(?:\+\d+)?(?:\s*(?:сер|эп)[\p{L}.]*)?\s*(?:из|of|з)\s*0*(\d{1,4})(?!\d)|\[0*(\d{1,4})-0*(\d{1,4})\]/iu

const NUMBERED = [
  /[[(](?!(?:19|20)\d\d)0*(\d{1,4})\s?[-–~]\s?0*(\d{1,4})(?=[\])+])/u,
  /(?<![\p{L}\d])s\d{1,2}[ .]?e0*(\d{1,4})(?:-?e0*(\d{1,4})|-0*(\d{1,4}))?(?![\dpрi])/iu,
  /(?<!\d)\d{1,2}[xх]0*(\d{1,3})(?!\d)/iu,
  /(?<![\p{L}\d])(?:e|(?:ep|episode|серия)[ ._]?)0*(\d{1,4})(?![\p{L}\d])/iu,
  /\s[-–]\s(?!(?:19|20)\d\d)0*(\d{2,4})(?:\s?[-–~]\s?0*(\d{2,4}))?(?:\s?v\d)?(?=\s*(?:end\s*)?(?:[[(]|\.\w+$|$))/iu
]

function numberedIn(title: string): ReleaseInfo['episodes'] {
  for (const pattern of NUMBERED) {
    const [, first, ...ends] = pattern.exec(title) ?? []
    if (first) return { first: Number(first), last: Number(ends.find(Boolean) ?? first) }
  }
  return undefined
}

function episodesOf(title: string): ReleaseInfo['episodes'] {
  const m = EPISODES.exec(title)
  if (!m) return numberedIn(title)
  if (m[4]) return { first: Number(m[4]), last: Number(m[5]) }
  return m[2]
    ? { first: Number(m[1]), last: Number(m[2]), total: Number(m[3]) }
    : { first: 1, last: Number(m[1]), total: Number(m[3]) }
}

export const voiceName = (text: string): string | undefined =>
  VOICES.find(([, ...patterns]) => patterns.some((p) => p.test(text)))?.[0]

export function parseTitle(title: string): ReleaseInfo {
  const quality = /(?<!\d)(2160|1440|1080|720|576|480)[pрi]/i.exec(title)?.[1]
  return {
    quality: quality ? Number(quality) : word('4k|uhd').test(title) ? 2160 : undefined,
    source: SOURCES.find(([, pattern]) => pattern.test(title))?.[0],
    hdr: word('hdr(?:10\\+?)?|dolby vision|dv').test(title),
    hevc: word('hevc|[hx]\\.?265').test(title),
    voices: VOICES.filter(([, ...patterns]) => patterns.some((p) => p.test(title))).map(
      ([name]) => name
    ),
    seasons: seasonsOf(title),
    episodes: episodesOf(title)
  }
}

interface Extra {
  info?: { voices?: string[]; seasons?: number[] }
  ffprobe?: { codec_type: string; width?: number }[]
}

const linesOf = (width = 0): number | undefined =>
  width ? (width > 2600 ? 2160 : width > 1400 ? 1080 : width > 1000 ? 720 : 480) : undefined

export function parseReleases(body: string): Release[] {
  const json = JSON.parse(body)
  const releases: (Partial<Release> & { extra?: Extra })[] = Array.isArray(json)
    ? json
        .filter((r) => r.protocol !== 'usenet')
        .map((r) => ({ ...r, link: r.magnetUrl ?? r.downloadUrl, tracker: r.indexer }))
    : json.Results.map((r) => ({
        title: r.Title?.replaceAll('&amp;', '&'),
        link: r.MagnetUri ?? r.Link,
        size: r.Size,
        seeders: r.Seeders,
        tracker: r.Tracker,
        extra: r
      }))
  return releases
    .flatMap(({ title = '', link, size, seeders, tracker = '', extra }) => {
      if (!link) return []
      const parsed = parseTitle(title)
      const { voices = [], seasons = [] } = extra?.info ?? {}
      const video = extra?.ffprobe?.find((s) => s.codec_type === 'video')
      return [
        {
          ...parsed,
          quality: parsed.quality ?? linesOf(video?.width),
          voices: [...new Set([...parsed.voices, ...voices.map((v) => voiceName(v) ?? v)])],
          seasons: parsed.seasons.length ? parsed.seasons : seasons,
          title,
          link,
          size: size ?? 0,
          seeders: seeders ?? 0,
          tracker
        }
      ]
    })
    .sort((a, b) => b.seeders - a.seeders)
}

const UNITS = ['Bytes', 'KiB', 'MiB', 'GiB', 'TiB']

export function bytesOf(text: string): number {
  const [amount, unit] = text.trim().split(' ')
  return Math.round(Number(amount) * 1024 ** UNITS.indexOf(unit)) || 0
}

export function parseNyaa(html: string): Release[] {
  const page = new DOMParser().parseFromString(html, 'text/html')
  return [...page.querySelectorAll('.torrent-list tbody tr')].flatMap((row) => {
    const link = row.querySelector('a[href^="magnet:"]')?.getAttribute('href')
    const title = row.querySelector('a[href^="/view/"]:not(.comments)')?.textContent
    if (!link || !title) return []
    const [size, , seeders] = [...row.querySelectorAll('td')].slice(3).map((td) => td.textContent)
    return [
      {
        ...parseTitle(title),
        voices: [],
        title,
        link,
        size: bytesOf(size),
        seeders: Number(seeders),
        tracker: 'Nyaa'
      }
    ]
  })
}

export interface Filter {
  quality?: number | null
  voice?: string | null
  season?: number | null
}

export interface Wanted {
  season: number
  numbers: number[]
  absolute?: number
}

/** 3: has the episode, 2: has its season, 1: has its number but names no season, 0: does not fit */
export function fitOf({ seasons, episodes }: ReleaseInfo, wanted?: Wanted): number {
  if (!wanted || (seasons.length && !seasons.includes(wanted.season))) return 0
  if (!episodes) return seasons.length ? 2 : 0
  const { first, last } = episodes
  const has = (number?: number): boolean =>
    number !== undefined && number >= first && number <= last
  if (!seasons.length) return has(wanted.absolute) ? 1 : 0
  return wanted.numbers.some(has) ? 3 : 0
}

const inSeason = (r: Release, season: number): boolean =>
  r.seasons.length ? r.seasons.includes(season) : season === 1

export const filterReleases = (releases: Release[], f: Filter, wanted?: Wanted): Release[] =>
  releases.filter(
    (r) =>
      (!f.quality || r.quality === f.quality) &&
      (!f.voice || r.voices.includes(f.voice)) &&
      (!f.season || inSeason(r, f.season) || (f.season === wanted?.season && fitOf(r, wanted) > 0))
  )

export function filterValues<K extends keyof Filter>(
  releases: Release[],
  filter: Filter,
  key: K
): NonNullable<Filter[K]>[] {
  const counts = new Map<number | string, number>()
  for (const r of filterReleases(releases, { ...filter, [key]: null })) {
    const values =
      key === 'quality' ? (r.quality ? [r.quality] : []) : key === 'voice' ? r.voices : r.seasons
    for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1)
  }
  const sorted = [...counts].sort(([a, m], [b, n]) =>
    key === 'voice' ? n - m : key === 'quality' ? Number(b) - Number(a) : Number(a) - Number(b)
  )
  return sorted.map(([value]) => value) as NonNullable<Filter[K]>[]
}

export interface Prefer extends Pick<Filter, 'quality' | 'voice'> {
  sort?: 'size' | null
}

export function sortReleases(
  releases: Release[],
  { quality, voice, sort }: Prefer,
  wanted?: Wanted
): Release[] {
  const fit = (r: Release): number => (r.seeders ? fitOf(r, wanted) : 0)
  const score = (r: Release): number =>
    r.seeders
      ? (voice && r.voices.includes(voice) ? 2 : 0) + (quality && r.quality === quality ? 1 : 0)
      : 0
  return releases.toSorted(
    (a, b) =>
      fit(b) - fit(a) || score(b) - score(a) || (sort ? b.size - a.size : b.seeders - a.seeders)
  )
}

/** Saved choices fill the untouched filters, unless they would hide the release that fits best */
export function withPrefer(
  releases: Release[],
  filter: Filter,
  prefer: Prefer,
  wanted?: Wanted
): Filter {
  const [best] = sortReleases(filterReleases(releases, filter, wanted), prefer, wanted)
  const { quality, voice } = prefer
  return {
    ...filter,
    quality: filter.quality === undefined && best?.quality === quality ? quality : filter.quality,
    voice:
      filter.voice === undefined && voice && best?.voices.includes(voice) ? voice : filter.voice
  }
}
