import { ownAnime, type Anime, type Rate } from '@renderer/lib/shikimori'
import { SHIKIMORI_URL } from '../../../shared/shikimori'

const TIMEOUT = 6000

const sent: number[] = []
async function slot(): Promise<void> {
  const at = Math.max(Date.now(), (sent.at(-1) ?? 0) + 220, (sent.at(-80) ?? 0) + 60_000)
  sent.push(at)
  await new Promise((resolve) => setTimeout(resolve, at - Date.now()))
}

async function request<T>(
  path: string,
  method = 'GET',
  body?: unknown,
  timeout = TIMEOUT
): Promise<T> {
  await slot()
  const res = await window.api.fetch(
    SHIKIMORI_URL + path,
    {
      method,
      ...(body !== undefined && {
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body)
      })
    },
    timeout
  )
  if (res.status >= 300) throw new Error(`Shikimori: ${method} ${path}, HTTP ${res.status}`)
  return JSON.parse(res.body)
}

const FIELDS = `fragment fields on Anime {
  id name japanese english russian franchise kind episodes episodesAired airedOn { date }
}`

const SEARCH = `query($japanese: String!, $title: String!) {
  japanese: animes(search: $japanese, limit: 50) { ...fields }
  title: animes(search: $title, limit: 50) { ...fields }
}
${FIELDS}`

const BY_ID = `query($ids: String!) {
  animes(ids: $ids, limit: 50) { ...fields }
}
${FIELDS}`

export const RANKED_PAGE = 30

const RANKED = `query($page: PositiveInt!, $order: OrderEnum!, $score: Int, $status: AnimeStatusString, $kind: AnimeKindString, $season: SeasonString, $genre: String) {
  animes(limit: ${RANKED_PAGE}, page: $page, order: $order, score: $score, status: $status, kind: $kind, season: $season, genre: $genre) {
    ...fields
    related { relationKind anime { id } }
  }
}
${FIELDS}`

interface RawAnime {
  id: string
  name: string
  japanese: string | null
  english: string | null
  russian: string | null
  franchise: string | null
  kind: string
  episodes: number
  episodesAired: number
  airedOn: { date: string | null } | null
}

const toAnime = (a: RawAnime): Anime => ({
  id: Number(a.id),
  name: a.name,
  titles: [a.name, a.japanese, a.english, a.russian].filter((t) => t !== null),
  franchise: a.franchise,
  kind: a.kind,
  start: a.airedOn?.date ?? null,
  episodes: a.episodes,
  aired: a.episodesAired
})

async function query<T = { animes: RawAnime[] }>(query: string, variables?: object): Promise<T> {
  const ask = (timeout: number): Promise<{ data: T }> =>
    request('/api/graphql', 'POST', { query, variables }, timeout)
  return (await ask(2500).catch(() => ask(TIMEOUT))).data
}

export async function findAnime(japanese: string, title: string): Promise<Anime[]> {
  const data = await query<Record<'japanese' | 'title', RawAnime[]>>(SEARCH, { japanese, title })
  const unique = new Map([...data.japanese, ...data.title].map((a) => [a.id, a]))
  return ownAnime([...unique.values()].map(toAnime), [japanese, title])
}

export const getAnime = async (ids: number[]): Promise<Anime[]> =>
  (await query(BY_ID, { ids: ids.join() })).animes.map(toAnime)

const CHRONOLOGY = `query($id: String!) {
  animes(ids: $id, limit: 1) { franchise chronology { ...fields } }
}
${FIELDS}`

export async function getChronology(id: number): Promise<Anime[]> {
  type Raw = { franchise: string | null; chronology: RawAnime[] }
  const { animes } = await query<{ animes: Raw[] }>(CHRONOLOGY, { id: String(id) })
  return animes.flatMap(({ franchise, chronology }) =>
    chronology
      .map(toAnime)
      .filter((a) => a.franchise === franchise && ['tv', 'movie', 'ova', 'ona'].includes(a.kind))
      .filter((a) => a.start)
      .sort((a, b) => a.start!.localeCompare(b.start!))
  )
}

export interface RankedAnime extends Anime {
  russian: string | null
  continues: number[]
}

export async function getRanked(filter: {
  page: number
  order: string
  score?: number
  status?: string
  kind?: string
  season?: string
  genre?: string
}): Promise<RankedAnime[]> {
  type Related = { relationKind: string; anime: { id: string } | null }
  type Raw = RawAnime & { related: Related[] }
  const { animes } = await query<{ animes: Raw[] }>(RANKED, filter)
  return animes.map((a) => ({
    ...toAnime(a),
    russian: a.russian,
    continues: a.related.flatMap((r) =>
      r.anime && ['prequel', 'parent_story'].includes(r.relationKind) ? [Number(r.anime.id)] : []
    )
  }))
}

const ADULT = [12, 33, 34, 539]

export async function getAnimeGenres(language: string): Promise<{ id: number; name: string }[]> {
  type Genre = { id: string; name: string; russian: string }
  const { genres } = await query<{ genres: Genre[] }>(
    '{ genres(entryType: Anime) { id name russian } }'
  )
  return genres
    .map((g) => ({ id: Number(g.id), name: language === 'ru-RU' ? g.russian : g.name }))
    .filter((g) => !ADULT.includes(g.id))
    .sort((a, b) => a.name.localeCompare(b.name))
}

export interface Me {
  id: number
  nickname: string
}

export const getMe = async (): Promise<Me | null> =>
  (await window.api.shikimori.signedIn()) ? request('/api/users/whoami') : null

export const getRates = (userId: number): Promise<Rate[]> =>
  request(`/api/v2/user_rates?user_id=${userId}&target_type=Anime&limit=5000`)

export async function getRate(userId: number, animeId: number): Promise<Rate | null> {
  const query = `user_id=${userId}&target_id=${animeId}&target_type=Anime`
  const rates = await request<Rate[]>(`/api/v2/user_rates?${query}`)
  return rates[0] ?? null
}

export const saveRate = (
  userId: number,
  animeId: number,
  rate: Rate | null,
  change: Partial<Pick<Rate, 'status' | 'episodes' | 'score'>>
): Promise<Rate> =>
  rate
    ? request(`/api/v2/user_rates/${rate.id}`, 'PATCH', { user_rate: change })
    : request('/api/v2/user_rates', 'POST', {
        user_rate: { user_id: userId, target_id: animeId, target_type: 'Anime', ...change }
      })
