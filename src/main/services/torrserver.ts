import { net } from 'electron'
import { getConfig } from './config'

export function torrServerFetch(url: string, opts: RequestInit): Promise<Response> {
  const { torrServer, torrServerLogin, torrServerPassword } = getConfig()
  const { protocol, origin } = new URL(url)
  const headers = new Headers(opts.headers)
  if (torrServerLogin && origin === new URL(torrServer).origin) {
    const pair = Buffer.from(`${torrServerLogin}:${torrServerPassword}`).toString('base64')
    headers.set('Authorization', `Basic ${pair}`)
  }
  return (protocol === 'https:' ? net.fetch : fetch)(url, { ...opts, headers })
}

export async function addTorrent(
  link: string,
  info: Record<string, string>
): Promise<{ hash: string }> {
  const { torrServer, parserUrl } = getConfig()
  const signal = AbortSignal.timeout(60_000)
  const post = async (path: string, body: BodyInit): Promise<{ hash: string }> => {
    const url = new URL(path, torrServer).href
    const res = await torrServerFetch(url, { method: 'POST', body, signal })
    if (!res.ok) throw new Error(`TorrServer: ${path}, HTTP ${res.status}`)
    return res.json()
  }

  if (parserUrl && new URL(link).origin === new URL(parserUrl).origin) {
    const res = await fetch(link, { redirect: 'manual', signal })
    const moved = res.headers.get('location')
    if (!moved) {
      if (!res.ok) throw new Error(`Парсер не отдал .torrent, HTTP ${res.status}`)
      const form = new FormData()
      form.append('file', await res.blob(), 'movie.torrent')
      form.append('save', 'true')
      for (const [name, value] of Object.entries(info)) form.append(name, value)
      return post('/torrent/upload', form)
    }
    link = new URL(moved, link).href
  }
  return post('/torrents', JSON.stringify({ action: 'add', link, ...info, save_to_db: true }))
}
