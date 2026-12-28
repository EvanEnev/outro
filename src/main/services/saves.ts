import { createWriteStream, existsSync, rmSync } from 'fs'
import { rename, rm, stat } from 'fs/promises'
import { extname, join, parse } from 'path'
import { Readable } from 'stream'
import { pipeline } from 'stream/promises'
import { setTimeout as sleep } from 'timers/promises'
import type { SaveRequest } from '../../shared/files'
import { ffmpeg, input } from './ffmpeg'
import { torrServerFetch } from './torrserver'

const ATTEMPTS = 5

const active = new Map<string, { controller: AbortController; part: string }>()

const sizeOf = (file: string): Promise<number> =>
  stat(file).then(
    ({ size }) => size,
    () => 0
  )

async function download(
  { source, size }: SaveRequest,
  part: string,
  signal: AbortSignal
): Promise<void> {
  for (let failed = 0; ;) {
    const from = await sizeOf(part)
    if (from === size) return
    try {
      const headers = { range: `bytes=${from}-` }
      const res = await torrServerFetch(source, { headers, signal })
      if (!res.ok || !res.body) throw new Error(`TorrServer: HTTP ${res.status}`)
      const flags = res.status === 206 ? 'a' : 'w'
      const body = Readable.fromWeb(res.body as Parameters<typeof Readable.fromWeb>[0])
      await pipeline(body, createWriteStream(part, { flags }), { signal })
    } catch (e) {
      failed = (await sizeOf(part)) > from ? 1 : failed + 1
      const full = (e as NodeJS.ErrnoException).code === 'ENOSPC'
      if (signal.aborted || full || failed === ATTEMPTS) throw e
      await sleep(2000, undefined, { signal })
    }
  }
}

async function merge(
  { source, size, audio, subtitles }: SaveRequest,
  part: string,
  signal: AbortSignal
): Promise<void> {
  const extras = [audio, subtitles].filter((track) => track !== undefined)
  const own = (track?: string): number => (track ? extras.indexOf(track) + 1 : 0)
  await ffmpeg(
    [
      ...[source, ...extras].flatMap(input),
      ...['-map', '0:v'],
      ...(audio ? ['-map', `${own(audio)}:a`] : []),
      ...['-map', '0:a?'],
      ...(subtitles ? ['-map', `${own(subtitles)}:s`] : []),
      ...['-map', '0:s?', '-map', '0:t?', '-c', 'copy'],
      // Matroska has no place for the subtitles of MP4
      ...(/\.(mp4|m4v|mov)(\?|$)/i.test(source) ? ['-c:s', 'srt'] : []),
      ...(audio ? ['-disposition:a', '0', '-disposition:a:0', 'default'] : []),
      ...(subtitles ? ['-disposition:s', '0', '-disposition:s:0', 'default'] : []),
      ...['-max_interleave_delta', '0', '-f', 'matroska', part]
    ],
    { signal }
  )
  // A broken connection looks like the end of the video to ffmpeg
  if ((await sizeOf(part)) < size * 0.8) throw new Error('Видео сохранилось не целиком')
}

function freeName(folder: string, name: string): string {
  const { name: stem, ext } = parse(name)
  for (let i = 1; ; i++) {
    const file = join(folder, i === 1 ? name : `${stem} (${i})${ext}`)
    if (!existsSync(file) && !existsSync(`${file}.part`)) return file
  }
}

/** Resolves to the path of the file, or to null when the user cancelled it */
export async function save(
  request: SaveRequest,
  onProgress: (share: number) => void
): Promise<string | null> {
  const { id, folder, size, audio, subtitles } = request
  const merged = Boolean(audio || subtitles)
  const plain = request.name.replace(/[\\/:*?"<>|\p{Cc}]/gu, ' ').trim()
  const name = merged ? `${plain.slice(0, plain.length - extname(plain).length)}.mkv` : plain
  const file = freeName(folder, name)
  const part = `${file}.part`
  const controller = new AbortController()
  const { signal } = controller
  active.set(id, { controller, part })
  const timer = setInterval(
    () => void sizeOf(part).then((done) => onProgress(Math.min(done / size, 1))),
    1000
  )
  try {
    await (merged ? merge(request, part, signal) : download(request, part, signal))
    await rename(part, file)
    return file
  } catch (e) {
    await rm(part, { force: true, maxRetries: 5 }).catch(console.warn)
    if (signal.aborted) return null
    throw e
  } finally {
    clearInterval(timer)
    active.delete(id)
  }
}

export const cancelSave = (id: string): void => active.get(id)?.controller.abort()

/** Nothing asynchronous finishes while the app quits */
export function dropSaves(): void {
  for (const { controller, part } of active.values()) {
    controller.abort()
    try {
      rmSync(part, { force: true })
    } catch (e) {
      console.warn(e)
    }
  }
}
