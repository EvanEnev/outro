import { TMDB } from 'tmdb-ts'
import { useSettings } from '@renderer/store/settings'
import { mirrorUrl } from '../../../shared/tmdb'

const token = import.meta.env.VITE_TMDB_TOKEN

// Mirrors cache answers by address and ignore the Authorization header, so the key goes into the address
const apiKey = (): string =>
  JSON.parse(atob(token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/'))).aud

async function tmdbFetch(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  const { offline, tmdbApiMirror, tmdbApiUrl } = useSettings.getState()
  if (offline) throw new Error('Включён офлайн-режим')
  if (!tmdbApiMirror) return fetch(input, init)
  const url = new URL(mirrorUrl(tmdbApiUrl, String(input)))
  url.searchParams.set('api_key', apiKey())
  const { status, body } = await window.api.fetch(url.href)
  return new Response(body, { status })
}

export default new TMDB(token, { fetch: tmdbFetch })
