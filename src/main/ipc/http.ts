import { ipcMain, net } from 'electron'
import { KODIK_URL, NYAA_URL, YUMMY_URL } from '../../shared/anime'
import {
  KINOPOISK_API_URL,
  KINOPOISK_RATING_URL,
  WIKIDATA_QUERY_URL,
  WIKIDATA_URL
} from '../../shared/kinopoisk'
import { LETTERBOXD_URL } from '../../shared/letterboxd'
import { MYSHOWS_URL } from '../../shared/myshows'
import { SHIKIMORI_URL } from '../../shared/shikimori'
import { getConfig } from '../services/config'
import { shikimoriFetch } from '../services/shikimori'
import { torrServerFetch } from '../services/torrserver'

const SERVICES = [
  LETTERBOXD_URL,
  MYSHOWS_URL,
  KINOPOISK_API_URL,
  KINOPOISK_RATING_URL,
  WIKIDATA_URL,
  WIKIDATA_QUERY_URL,
  NYAA_URL,
  YUMMY_URL,
  KODIK_URL
]

function senderFor(url: string): typeof shikimoriFetch | undefined {
  const { torrServer, parserUrl, tmdbApiMirror, tmdbApiUrl } = getConfig()
  const { hostname, origin } = new URL(url)
  if (hostname === new URL(torrServer).hostname) return torrServerFetch
  if (origin === SHIKIMORI_URL) return shikimoriFetch
  const others = [...SERVICES, parserUrl, tmdbApiMirror && tmdbApiUrl]
  return others.some((base) => base && new URL(base).origin === origin) ? net.fetch : undefined
}

/** Any answer will do: one of the servers may be down or blocked while the internet works */
function isOnline(): Promise<boolean> {
  const { tmdbApiMirror, tmdbApiUrl } = getConfig()
  const servers = [
    'https://api.themoviedb.org',
    SHIKIMORI_URL,
    'https://github.com',
    ...(tmdbApiMirror ? [tmdbApiUrl] : [])
  ]
  const signal = AbortSignal.timeout(8_000)
  return Promise.any(
    servers.map((url) => net.fetch(url, { method: 'HEAD', cache: 'no-store', signal }))
  ).then(
    () => true,
    () => false
  )
}

export function registerHttpIpc(): void {
  ipcMain.handle('http:online', () => isOnline())

  ipcMain.handle('http:fetch', async (_e, url: string, opts?: RequestInit, timeout = 15_000) => {
    const send = senderFor(url)
    if (getConfig().offline && send !== torrServerFetch) throw new Error('Включён офлайн-режим')
    if (!send) throw new Error(`Адреса нет в настройках: ${new URL(url).origin}`)
    const signal = AbortSignal.timeout(timeout)
    try {
      const res = await send(url, { ...opts, signal })
      const headers = Object.fromEntries(res.headers)
      return { status: res.status, headers, body: await res.text() }
    } catch (e) {
      if (!signal.aborted) throw e
      throw new Error(`${new URL(url).origin} не ответил за ${timeout / 1000} с`, { cause: e })
    }
  })
}
