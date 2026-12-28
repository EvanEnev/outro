import { createWriteStream, existsSync, mkdirSync, rmSync } from 'fs'
import { rename, rm, stat, statfs } from 'fs/promises'
import { dirname, extname, join, parse } from 'path'
import { Readable } from 'stream'
import { pipeline } from 'stream/promises'
import { setTimeout as sleep } from 'timers/promises'
import { z } from 'zod'
import type { SaveRequest } from '../../shared/files'
import { ffmpeg, input } from './ffmpeg'
import { readStore } from './store'
import { torrServerFetch } from './torrserver'

const ATTEMPTS = 5

interface Active {
  controller: AbortController
  part: string
  merged: boolean
  done: Promise<unknown>
}

const active = new Map<string, Active>()

/** The reason to stop when the save is going to be continued later */
const LATER = 'later'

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

export function targetFor(folder: string, name: string, merged: boolean): string {
  const plain = name.replace(/[\\/:*?"<>|\p{Cc}]/gu, ' ').trim()
  return freeName(
    folder,
    merged ? `${plain.slice(0, plain.length - extname(plain).length)}.mkv` : plain
  )
}

/**
 * Resolves to the path of the file, or to null when the user cancelled it.
 * After a failure the loaded part stays, and saving to the same file goes on from there.
 */
export async function save(
  request: SaveRequest,
  onProgress: (share: number) => void
): Promise<string | null> {
  const { id, file, size, audio, subtitles } = request
  const merged = Boolean(audio || subtitles)
  // After a reload the window asks again for what is still being written
  const before = active.get(id)
  before?.controller.abort(LATER)
  await before?.done
  mkdirSync(dirname(file), { recursive: true })
  // The app was closed after the last byte, but before the file was recorded
  if (!merged && (await sizeOf(file)) === size) return file
  const controller = new AbortController()
  const part = `${file}.part`
  const job = write(request, merged, controller.signal, onProgress).finally(() => active.delete(id))
  active.set(id, { controller, part, merged, done: job.catch(() => {}) })
  return job
}

async function write(
  request: SaveRequest,
  merged: boolean,
  signal: AbortSignal,
  onProgress: (share: number) => void
): Promise<string | null> {
  const { file, size } = request
  const part = `${file}.part`
  const timer = setInterval(
    () => void sizeOf(part).then((done) => onProgress(Math.min(done / size, 1))),
    1000
  )
  try {
    await (merged ? merge(request, part, signal) : download(request, part, signal))
    // Something else may have taken the name since the last run
    const free = existsSync(file) ? freeName(dirname(file), parse(file).base) : file
    await rename(part, free)
    return free
  } catch (e) {
    if (merged || (signal.aborted && signal.reason !== LATER)) {
      await rm(part, { force: true, maxRetries: 5 }).catch(console.warn)
    }
    if (signal.aborted) return null
    throw e
  } finally {
    clearInterval(timer)
  }
}

/** A stopped save is not active, so its part is found by the file */
export async function cancelSave(id: string, file?: string): Promise<void> {
  const job = active.get(id)
  if (job) job.controller.abort()
  else if (file) await rm(`${file}.part`, { force: true, maxRetries: 5 })
}

/** The folder may not exist yet, then its disk is known by the nearest parent */
export async function freeSpace(path: string): Promise<number> {
  try {
    const { bavail, bsize } = await statfs(path)
    return bavail * bsize
  } catch (e) {
    if (dirname(path) === path) throw e
    return freeSpace(dirname(path))
  }
}

const savedSchema = z.object({
  state: z.object({ files: z.record(z.string(), z.object({ file: z.string() })) })
})

/** Deletes only what the app has saved itself */
export async function removeSaved(files: string[]): Promise<void> {
  const { state } = savedSchema.parse(JSON.parse(readStore('downloads') ?? 'null'))
  const own = new Set(Object.values(state.files).map(({ file }) => file))
  for (const file of files.filter((f) => own.has(f))) {
    await rm(file, { force: true, maxRetries: 5 }).catch(console.warn)
  }
}

/** Nothing asynchronous finishes while the app quits; ffmpeg cannot go on from the middle */
export function dropSaves(): void {
  for (const { controller, part, merged } of active.values()) {
    controller.abort(LATER)
    if (!merged) continue
    try {
      rmSync(part, { force: true })
    } catch (e) {
      console.warn(e)
    }
  }
}
