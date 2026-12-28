import { app, net, protocol } from 'electron'
import { existsSync } from 'fs'
import { mkdir, readdir, rename, rm, writeFile } from 'fs/promises'
import { join } from 'path'
import { pathToFileURL } from 'url'
import { KEPT_IMAGES, mirrorUrl, TMDB_IMAGES } from '../../shared/tmdb'
import { getConfig } from './config'

const folder = join(app.getPath('userData'), 'images')

function nameOf(url: string, base: string): string | undefined {
  const [, size, file] = /^\/(\w+)\/([\w-]+\.\w+)$/.exec(url.slice(base.length)) ?? []
  return url.startsWith(base) && size ? `${size}-${file}` : undefined
}

async function load(url: string, file: string): Promise<void> {
  const { tmdbImagesMirror, tmdbImagesUrl } = getConfig()
  const from = tmdbImagesMirror ? mirrorUrl(tmdbImagesUrl, url) : url
  const res = await net.fetch(from, { signal: AbortSignal.timeout(30_000) })
  if (!res.ok) throw new Error(`${from}: HTTP ${res.status}`)
  await writeFile(`${file}.tmp`, Buffer.from(await res.arrayBuffer()))
  await rename(`${file}.tmp`, file)
}

async function keep(urls: string[]): Promise<void> {
  const wanted = new Map(
    urls.flatMap((url) => {
      const name = nameOf(url, TMDB_IMAGES)
      return name ? [[name, url] as const] : []
    })
  )
  await mkdir(folder, { recursive: true })
  const extra = (await readdir(folder)).filter((name) => !wanted.has(name))
  await Promise.all(extra.map((name) => rm(join(folder, name), { force: true })))
  if (getConfig().offline) return
  for (const [name, url] of wanted) {
    const file = join(folder, name)
    if (!existsSync(file)) await load(url, file).catch(console.warn)
  }
}

let queue = Promise.resolve()

/** Takes all the images that have to stay: the missing ones are loaded, the others are deleted */
export const keepImages = (urls: string[]): Promise<void> =>
  (queue = queue.catch(() => {}).then(() => keep(urls)))

/** Has to be called before the app is ready */
export const registerImageScheme = (): void =>
  protocol.registerSchemesAsPrivileged([
    {
      scheme: new URL(KEPT_IMAGES).protocol.slice(0, -1),
      privileges: { standard: true, secure: true }
    }
  ])

export function serveImages(): void {
  protocol.handle(new URL(KEPT_IMAGES).protocol.slice(0, -1), async ({ url }) => {
    const name = nameOf(url, KEPT_IMAGES)
    const file = name && join(folder, name)
    if (!file || !existsSync(file)) return new Response(null, { status: 404 })
    return net.fetch(pathToFileURL(file).href)
  })
}
