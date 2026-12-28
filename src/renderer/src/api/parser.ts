import type { CardItem } from '@renderer/components/home/Top'
import { parseNyaa, parseReleases, type Release } from '@renderer/lib/releases'
import { useSettings } from '@renderer/store/settings'
import { NYAA_URL } from '../../../shared/anime'

const CATEGORIES = { movie: '2000,5070', tv: '5000' }

export async function searchReleases(query: string, type: CardItem['type']): Promise<Release[]> {
  const { parserType, parserUrl, parserKey } = useSettings.getState()
  const params =
    parserType === 'prowlarr'
      ? CATEGORIES[type].split(',').map((c) => ['categories', c])
      : [
          ['apikey', parserKey],
          ['Category[]', CATEGORIES[type]]
        ]
  const path = parserType === 'prowlarr' ? '/api/v1/search' : '/api/v2.0/indexers/all/results'
  const search = new URLSearchParams([
    [parserType === 'prowlarr' ? 'query' : 'Query', query],
    ...params
  ])

  const res = await window.api.fetch(
    `${parserUrl.replace(/\/+$/, '')}${path}?${search}`,
    { headers: { 'x-api-key': parserKey } },
    60_000
  )
  if (res.status === 401 || res.status === 403) throw new Error('denied')
  if (res.status !== 200) throw new Error(`HTTP ${res.status}`)
  return parseReleases(res.body)
}

export async function searchNyaa(query: string): Promise<Release[]> {
  const search = new URLSearchParams({ c: '1_0', s: 'seeders', o: 'desc', q: query })
  const { status, body } = await window.api.fetch(`${NYAA_URL}/?${search}`, undefined, 30_000)
  if (status !== 200) throw new Error(`Nyaa: HTTP ${status}`)
  return parseNyaa(body)
}
