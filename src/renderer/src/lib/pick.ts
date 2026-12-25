import type { CardItem } from '@renderer/components/home/Top'

type Kind = CardItem['type']

export const QUESTIONS = ['type', 'mood', 'time', 'age', 'fame'] as const
export type Question = (typeof QUESTIONS)[number]
export type Answers = Partial<Record<Question | 'collection', string>>

export const COLLECTIONS = {
  loop: { keyword: '10854', image: '/4V1yIoAKPMRQwGBaSses8Bp2nsi.jpg' },
  heist: { keyword: '10051', image: '/8ZTVqvKDQ8emSGUEMjsS4yHAwrp.jpg' },
  ruins: { keyword: '4458', image: '/uT895WNwm0aIJRtGizcQhrejWUo.jpg' },
  cyberpunk: { keyword: '12190', image: '/bFrAd2tAgmuS81EOSrNobqZ0eks.jpg' },
  real: { keyword: '9672', image: '/sCzcYW9h55WcesOqA12cgEr9Exw.jpg' },
  space: { keyword: '161176', image: '/zqkmTXzjkAgXmEWLRsY4UpTWCeo.jpg' },
  detective: { keyword: '12570', image: '/iWak7wT0j6ycCc8lKr4NBz9c7n5.jpg' },
  survival: { keyword: '10349', image: '/lzMS0CI3FLQYC5EgJoWeIaEt0lm.jpg' },
  isekai: { keyword: '237451', image: '/wJi7fRmHw0wRMldUY28sSzXpp4G.jpg' }
}
export type Collection = keyof typeof COLLECTIONS

const ANSWERS = {
  type: ['movie', 'tv', 'anime'],
  mood: ['laugh', 'nerves', 'think', 'escape'],
  age: ['new', 'modern', 'classic'],
  fame: ['known', 'rare']
} as const
const TIMES = {
  movie: ['short', 'normal', 'long'],
  tv: ['mini', 'ended', 'running'],
  anime: ['film', 'series'],
  any: ['short', 'evening', 'series']
} as const

export type Option =
  | (typeof ANSWERS)[keyof typeof ANSWERS][number]
  | (typeof TIMES)[keyof typeof TIMES][number]
  | 'any'

export const optionsOf = (question: Question, { type }: Answers): Option[] => [
  ...(question === 'time' ? (TIMES[type as keyof typeof TIMES] ?? TIMES.any) : ANSWERS[question]),
  'any'
]

export interface Filter {
  sort_by: 'popularity.desc' | 'vote_count.desc'
  'vote_average.gte': number
  'vote_count.gte': number
  'vote_count.lte'?: number
  'with_runtime.gte'?: number
  'with_runtime.lte'?: number
  with_genres?: string
  without_genres?: string
  with_keywords?: string
  without_keywords?: string
  with_original_language?: string
  with_type?: string
  with_status?: string
  from: string
  to: string
}

const MOODS: Record<string, Record<Kind, [string, string]>> = {
  laugh: { movie: ['35', '18'], tv: ['35', '18'] },
  nerves: { movie: ['27|53', '35'], tv: ['80|9648', '35'] },
  think: { movie: ['18', '27,53,10751'], tv: ['18', '80,9648,10766'] },
  escape: { movie: ['12|14|878', '18,27,35,53'], tv: ['10759|10765', '18,35,80,9648'] }
}
const NEVER: Record<Kind, string> = { movie: '99,10402', tv: '99,10762,10763,10764,10767' }

const LENGTHS: Record<string, Partial<Record<Kind, Partial<Filter>>>> = {
  short: { movie: { 'with_runtime.gte': 60, 'with_runtime.lte': 100 } },
  normal: { movie: { 'with_runtime.gte': 101, 'with_runtime.lte': 140 } },
  long: { movie: { 'with_runtime.gte': 141 } },
  evening: { movie: { 'with_runtime.gte': 101 } },
  film: { movie: {} },
  series: { tv: {} },
  mini: { tv: { with_type: '2' } },
  ended: { tv: { with_type: '4', with_status: '3' } },
  running: { tv: { with_type: '4', with_status: '0' } }
}

const ANIME = '210024'

const day = (date: Date): string => date.toISOString().slice(0, 10)

export function filtersFor(
  { type, mood, time, age, fame, collection }: Answers,
  now = new Date()
): Partial<Record<Kind, Filter>> {
  const recent = new Date(now)
  recent.setFullYear(now.getFullYear() - 2)
  const before = new Date(recent.getTime() - 86_400_000)
  const [from, to] = {
    new: [day(recent), day(now)],
    modern: ['2000-01-01', day(before)],
    classic: ['1900-01-01', '1999-12-31']
  }[age ?? ''] ?? ['1900-01-01', day(fame === 'rare' ? before : now)]

  const build = (kind: Kind): Filter | undefined => {
    const length = LENGTHS[time ?? ''] ?? { movie: {}, tv: {} }
    if (!length[kind] || (type === 'movie' && kind === 'tv') || (type === 'tv' && kind === 'movie'))
      return undefined
    const [genres, others] = MOODS[mood ?? '']?.[kind] ?? []
    const share = age === 'new' ? 0.2 : 1
    const known = (kind === 'movie' && type !== 'anime' ? 500 : 200) * share
    return {
      sort_by: 'popularity.desc',
      'vote_average.gte': 6,
      'vote_count.gte': 40 * share,
      ...(kind === 'tv' && { with_type: '2|4' }),
      ...length[kind],
      with_genres: genres,
      without_genres: [NEVER[kind], others].filter(Boolean).join(),
      with_keywords: COLLECTIONS[collection as Collection]?.keyword,
      ...(type === 'anime' && { with_keywords: ANIME, with_original_language: 'ja' }),
      ...((type === 'movie' || type === 'tv') && { without_keywords: ANIME }),
      ...(fame === 'known' && { sort_by: 'vote_count.desc', 'vote_count.gte': known }),
      ...(fame === 'rare' && {
        'vote_average.gte': 7,
        'vote_count.gte': known / 5,
        'vote_count.lte': known - 1
      }),
      from,
      to
    }
  }
  const movie = build('movie')
  const tv = build('tv')
  return { ...(movie && { movie }), ...(tv && { tv }) }
}

const list = (ids = ''): number[] => ids.split(/[|,]/).filter(Boolean).map(Number)

interface Listed {
  genre_ids: number[]
  original_language: string
  vote_average: number
  vote_count: number
  release_date?: string
  first_air_date?: string
}

export function fits(filter: Filter, title: Listed): boolean {
  const date = title.release_date ?? title.first_air_date ?? ''
  const anime = title.original_language === 'ja' && title.genre_ids.includes(16)
  const has = (id: number): boolean => title.genre_ids.includes(id)
  const wanted = list(filter.with_genres)
  return (
    (!wanted.length || wanted.some(has)) &&
    !list(filter.without_genres).some(has) &&
    title.vote_average >= filter['vote_average.gte'] &&
    title.vote_count >= filter['vote_count.gte'] &&
    title.vote_count <= (filter['vote_count.lte'] ?? Infinity) &&
    date >= filter.from &&
    date <= filter.to &&
    (filter.with_original_language ? anime : !filter.without_keywords || !anime)
  )
}

export function rightLength(
  title: {
    runtime: { hours: number; minutes: number } | null
    seasons: { number: number }[]
    status: string | null
  },
  time = 'any'
): boolean {
  if (time === 'mini') return title.seasons.filter((s) => s.number > 0).length === 1
  if (time === 'ended') return title.status === 'ended'
  if (time === 'running') return title.status === 'returning'
  const range = LENGTHS[time]?.movie
  if (!range || !('with_runtime.gte' in range)) return true
  const minutes = title.runtime ? title.runtime.hours * 60 + title.runtime.minutes : 0
  return minutes >= range['with_runtime.gte']! && minutes <= (range['with_runtime.lte'] ?? Infinity)
}

export const insertAfter = (items: CardItem[], after: CardItem, extra: CardItem[]): CardItem[] =>
  items.flatMap((item) =>
    item.id === after.id && item.type === after.type ? [item, ...extra] : [item]
  )
