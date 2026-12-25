import { app, net, shell } from 'electron'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { SHIKIMORI_URL } from '../../shared/shikimori'

const CLIENT_ID = import.meta.env.MAIN_VITE_SHIKIMORI_CLIENT_ID
const CLIENT_SECRET = import.meta.env.MAIN_VITE_SHIKIMORI_CLIENT_SECRET
const REDIRECT = 'urn:ietf:wg:oauth:2.0:oob'

const tokenSchema = z.object({ access: z.string(), refresh: z.string(), expires: z.number() })
type Token = z.infer<typeof tokenSchema>

const file = join(app.getPath('userData'), 'shikimori.json')

function load(): Token | null {
  try {
    return tokenSchema.parse(JSON.parse(readFileSync(file, 'utf8')))
  } catch {
    return null
  }
}

let token = load()
let verifier = ''
let refreshing: Promise<void> | undefined

function save(next: Token | null): void {
  token = next
  if (next) writeFileSync(file, JSON.stringify(next), { mode: 0o600 })
  else rmSync(file, { force: true })
}

export const isSignedIn = (): boolean => token !== null

export const logout = (): void => save(null)

async function requestToken(grant: Record<string, string>): Promise<void> {
  const res = await net.fetch(`${SHIKIMORI_URL}/oauth/token`, {
    method: 'POST',
    headers: { 'User-Agent': app.name },
    body: new URLSearchParams({
      client_id: CLIENT_ID,
      ...(CLIENT_SECRET && { client_secret: CLIENT_SECRET }),
      redirect_uri: REDIRECT,
      ...grant
    }),
    signal: AbortSignal.timeout(15_000)
  })
  if (res.status === 400 || res.status === 401) save(null)
  if (!res.ok) throw new Error(`Shikimori: вход, HTTP ${res.status}`)
  const body = await res.json()
  save({
    access: body.access_token,
    refresh: body.refresh_token,
    expires: Date.now() + (body.expires_in - 60) * 1000
  })
}

export function login(): Promise<void> {
  verifier = randomBytes(32).toString('base64url')
  const query = new URLSearchParams({
    response_type: 'code',
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT,
    scope: 'user_rates',
    state: randomUUID(),
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256'
  })
  return shell.openExternal(`${SHIKIMORI_URL}/oauth/authorize?${query}`)
}

export const finishLogin = (code: string): Promise<void> =>
  requestToken({ grant_type: 'authorization_code', code, code_verifier: verifier })

export async function shikimoriFetch(url: string, opts: RequestInit): Promise<Response> {
  if (token && token.expires < Date.now()) {
    refreshing ??= requestToken({
      grant_type: 'refresh_token',
      refresh_token: token.refresh
    }).finally(() => (refreshing = undefined))
    await refreshing.catch(console.error)
  }
  const used = token
  const res = await net.fetch(url, {
    ...opts,
    headers: {
      ...(opts.headers as Record<string, string>),
      'User-Agent': app.name,
      ...(used && { Authorization: `Bearer ${used.access}` })
    }
  })
  if (res.status !== 401 || !used) return res
  if (token === used) save(null)
  return shikimoriFetch(url, opts)
}
