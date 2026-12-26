import type { MyShowsEpisode, UserShow } from '@renderer/lib/myshows'
import { useMyShows } from '@renderer/store/myshows'
import { MYSHOWS_URL } from '../../../shared/myshows'

const post = (
  path: string,
  body: object,
  headers?: Record<string, string>
): ReturnType<typeof window.api.fetch> =>
  window.api.fetch(MYSHOWS_URL + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body)
  })

/** The token, or null when the login or the password is wrong */
export async function signIn(login: string, password: string): Promise<string | null> {
  const { status, body } = await post('/api/session', { login, password })
  if (status === 401 || status === 422) return null
  const token = status === 200 && JSON.parse(body).token
  if (!token) throw new Error(`MyShows: вход, HTTP ${status}`)
  return token
}

async function call<T>(method: string, params: object): Promise<T | null> {
  const { token } = useMyShows.getState()
  const { status, body } = await post(
    '/v3/rpc/',
    { jsonrpc: '2.0', method, params, id: 1 },
    { authorization2: `Bearer ${token}` }
  )
  if (status !== 200) throw new Error(`MyShows: ${method}, HTTP ${status}`)
  const { result, error } = JSON.parse(body)
  if (error?.code === 404) return null
  if (error?.code === 401) useMyShows.setState((s) => (s.token === token ? { token: '' } : s))
  if (error) throw new Error(`MyShows: ${method}, ${error.message}`)
  return result
}

export async function getUserShows(): Promise<UserShow[]> {
  const shows = await call<UserShow[]>('profile.Shows', {})
  if (!shows) throw new Error('MyShows: список сериалов не пришёл')
  return shows
}

export const getWatchedEpisodes = async (
  showId: number
): Promise<{ id: number; watchDate?: string }[]> =>
  (await call<{ id: number; watchDate?: string }[]>('profile.Episodes', { showId })) ?? []

export const getShow = (
  showId: number
): Promise<{ imdbId: number | null; episodes: MyShowsEpisode[] } | null> =>
  call('shows.GetById', { showId, withEpisodes: true })

export const findShow = async (imdb: string): Promise<number | undefined> =>
  (
    await call<{ id: number }>('shows.GetByExternalId', {
      id: Number(imdb.replace('tt', '')),
      source: 'imdb'
    })
  )?.id

export const setStatus = (id: number, status: UserShow['watchStatus']): Promise<unknown> =>
  call('manage.SetShowStatus', { id, status })

export const rateShow = (id: number, rating: number): Promise<unknown> =>
  call('manage.RateShow', { id, rating })

export const setEpisode = (id: number, watched: boolean): Promise<unknown> =>
  watched ? call('manage.CheckEpisode', { id, rating: 0 }) : call('manage.UnCheckEpisode', { id })
