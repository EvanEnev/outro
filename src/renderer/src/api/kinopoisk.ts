import tmdb from '@renderer/api/tmdb'
import { movieCard, tvCard } from '@renderer/api/cards'
import type { CardItem } from '@renderer/components/home/Top'
import { parseScores, type Scores } from '@renderer/lib/kinopoisk'
import { useSettings } from '@renderer/store/settings'
import {
  KINOPOISK_API_URL,
  KINOPOISK_RATING_URL,
  WIKIDATA_QUERY_URL,
  WIKIDATA_URL
} from '../../../shared/kinopoisk'

async function load(url: string, opts?: RequestInit): Promise<string> {
  const { status, body } = await window.api.fetch(url, opts)
  if (status !== 200) throw new Error(`${new URL(url).host}: HTTP ${status}`)
  return body
}

export async function getScores(wikidata: string): Promise<Scores> {
  const query = new URLSearchParams({
    action: 'wbgetclaims',
    entity: wikidata,
    property: 'P2603',
    format: 'json'
  })
  const { claims } = JSON.parse(await load(`${WIKIDATA_URL}/w/api.php?${query}`))
  const id = claims?.P2603?.[0].mainsnak.datavalue?.value
  return id ? parseScores(await load(`${KINOPOISK_RATING_URL}/${id}.xml`)) : {}
}

type Found = Record<'kp' | 'movie' | 'tv', { value: string } | undefined>

async function getCard(type: CardItem['type'], id: number): Promise<CardItem> {
  const { contentLanguage } = useSettings.getState()
  if (type === 'tv') {
    const show = await tmdb.tvShows.details(id, undefined, contentLanguage)
    return tvCard({ ...show, genre_ids: show.genres.map((g) => g.id) })
  }
  const film = await tmdb.movies.details(id, undefined, contentLanguage)
  return movieCard({ ...film, genre_ids: film.genres.map((g) => g.id) })
}

const BATCH = 200

export async function findByKinopoisk(ids: string[]): Promise<Map<string, CardItem>> {
  const cards = new Map<string, CardItem>()
  for (let i = 0; i < ids.length; i += BATCH) {
    const values = ids.slice(i, i + BATCH).map((id) => `"${id}"`)
    const query = `SELECT ?kp ?movie ?tv {
      VALUES ?kp { ${values.join(' ')} }
      ?title wdt:P2603 ?kp.
      OPTIONAL { ?title wdt:P4947 ?movie }
      OPTIONAL { ?title wdt:P4983 ?tv }
    }`
    const answer = await load(`${WIKIDATA_QUERY_URL}/sparql`, {
      method: 'POST',
      headers: {
        accept: 'application/sparql-results+json',
        'content-type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({ query }).toString()
    })
    const rows: Found[] = JSON.parse(answer).results.bindings
    for (let n = 0; n < rows.length; n += 10) {
      await Promise.all(
        rows.slice(n, n + 10).map(async ({ kp, movie, tv }) => {
          const id = Number((movie ?? tv)?.value)
          if (!id) return
          const card = await getCard(movie ? 'movie' : 'tv', id).catch(() => null)
          if (card) cards.set(kp!.value, card)
        })
      )
    }
  }
  return cards
}

/** Rating by Kinopoisk number; null while the service is still collecting them */
export async function getVotes(user: string, key: string): Promise<Record<string, number> | null> {
  const votes: Record<string, number> = {}
  for (let page = 1, pages = 1; page <= pages; page++) {
    const { status, body } = await window.api.fetch(
      `${KINOPOISK_API_URL}/api/v1/kp_users/${encodeURIComponent(user)}/votes?page=${page}`,
      { headers: { 'x-api-key': key } }
    )
    if (status === 401 || status === 403) throw new Error('denied')
    if (status === 402 || status === 429) throw new Error('limit')
    if (status === 404) throw new Error('missing')
    if (status !== 200) throw new Error(`HTTP ${status}`)
    const { totalPages, items } = JSON.parse(body) as {
      totalPages: number
      items: { kinopoiskId: number; userRating: number }[]
    }
    pages = totalPages
    for (const { kinopoiskId, userRating } of items) {
      if (userRating) votes[kinopoiskId] = userRating
    }
  }
  return Object.keys(votes).length ? votes : null
}
