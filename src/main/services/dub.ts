import { app, net } from 'electron'
import { createHash } from 'crypto'
import { existsSync } from 'fs'
import { appendFile, mkdir, mkdtemp, readdir, rename, rm, stat, utimes } from 'fs/promises'
import { join } from 'path'
import type { DubProgress, DubRequest } from '../../shared/files'
import { align, PROBES, RATE, soundOf, type Piece, type Sound } from './align'
import { ffmpeg, input } from './ffmpeg'

const folder = join(app.getPath('userData'), 'dubs')
const KEEP = 6
const AT_ONCE = 16
const TIMEOUT = 10 * 60_000
const PART_TIMEOUT = 15_000

export class NoMatch extends Error {}

/** Gaps in timestamps become silence, so the position in the samples is the position in time */
const EVEN = 'aresample=async=1:first_pts=0'

async function soundIn(args: string[], signal: AbortSignal): Promise<Sound> {
  const output = ['-vn', '-map', '0:a:0', '-af', EVEN, '-ac', '1', '-ar', `${RATE}`]
  const { stdout } = await ffmpeg([...args, ...output, '-f', 's16le', 'pipe:1'], { signal })
  const { buffer, byteOffset, length } = stdout
  return soundOf(new Int16Array(buffer.slice(byteOffset, byteOffset + length - (length % 2))))
}

async function durationOf(source: string, signal: AbortSignal): Promise<number> {
  // Without an output ffmpeg describes the input and exits with an error
  const { stderr } = await ffmpeg(input(source), { signal }).catch((e) => {
    if (!e.stderr) throw e
    return e as { stderr: Buffer }
  })
  const [, hours, minutes, seconds] = /Duration: (\d+):(\d+):([\d.]+)/.exec(`${stderr}`) ?? []
  if (!seconds) throw new Error(`Длительность видео не определилась: ${`${stderr}`.slice(-500)}`)
  return Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds)
}

/** ffmpeg would load the segments one by one, and Kodik is slow and stalls on some of them */
async function download(
  playlist: string,
  file: string,
  signal: AbortSignal,
  onProgress: (share: number) => void
): Promise<void> {
  const load = async (url: string): Promise<Buffer> => {
    for (let attempt = 1; ; attempt++) {
      try {
        const limited = AbortSignal.any([signal, AbortSignal.timeout(PART_TIMEOUT)])
        const res = await net.fetch(url, { signal: limited })
        if (!res.ok) throw new Error(`${new URL(url).host}: HTTP ${res.status}`)
        return Buffer.from(await res.arrayBuffer())
      } catch (e) {
        if (signal.aborted || attempt === 5) throw e
      }
    }
  }
  const lines = `${await load(playlist)}`.split(/\r?\n/)
  const parts = lines.filter((line) => line && !line.startsWith('#'))
  if (!parts.length) throw new Error('Kodik: в списке нет ни одного куска')
  const loading: Promise<Buffer>[] = []
  for (let i = 0; i < parts.length + AT_ONCE; i++) {
    if (i < parts.length) {
      const part = load(new URL(parts[i], playlist).href)
      // A failure is thrown when its turn comes, until then it must not count as unhandled
      part.catch(() => {})
      loading.push(part)
    }
    if (i >= AT_ONCE && loading.length) {
      await appendFile(file, (await loading.shift())!)
      onProgress((i - AT_ONCE + 1) / parts.length)
    }
  }
}

function filterFor(pieces: Piece[], duration: number): string {
  const format = 'aformat=sample_rates=48000:channel_layouts=stereo'
  const chains: string[] = []
  const add = (chain: string): number => chains.push(`${chain}[p${chains.length}]`)
  const silence = (length: number): void => {
    if (length > 0.001) add(`anullsrc=r=48000:cl=stereo,atrim=end=${length.toFixed(3)}`)
  }
  let at = 0
  pieces.forEach(({ from, to, dubFrom, dubTo }, i) => {
    silence(from - at)
    const tempo = (dubTo - dubFrom) / (to - from)
    add(
      [
        `[s${i}]atrim=${dubFrom.toFixed(3)}:${dubTo.toFixed(3)}`,
        'asetpts=PTS-STARTPTS',
        ...(Math.abs(tempo - 1) > 1e-6 ? [`atempo=${tempo.toFixed(6)}`] : []),
        `apad=whole_dur=${(to - from).toFixed(3)}`,
        `atrim=end=${(to - from).toFixed(3)}`
      ].join(',')
    )
    at = to
  })
  silence(duration - at)
  const copies = pieces.map((_, i) => `[s${i}]`).join('')
  const parts = chains.map((_, i) => `[p${i}]`).join('')
  return [
    `[0:a:0]${EVEN},${format},asplit=${pieces.length}${copies}`,
    ...chains,
    `${parts}concat=n=${chains.length}:v=0:a=1[out]`
  ].join(';')
}

async function prune(): Promise<void> {
  const dated = await Promise.all(
    (await readdir(folder)).map(async (name) => {
      const path = join(folder, name)
      return { path, used: (await stat(path)).mtimeMs }
    })
  )
  const tracks = dated.filter(({ path }) => path.endsWith('.mka'))
  const old = tracks.sort((a, b) => b.used - a.used).slice(KEEP)
  const left = dated.filter((d) => !tracks.includes(d) && d.used < Date.now() - 2 * TIMEOUT)
  await Promise.all([...old, ...left].map(({ path }) => rm(path, { recursive: true, force: true })))
}

type OnProgress = (progress: DubProgress) => void

async function make(
  { video, stream, name }: DubRequest,
  track: string,
  controller: AbortController,
  onProgress: OnProgress
): Promise<void> {
  await mkdir(folder, { recursive: true })
  const work = await mkdtemp(join(folder, 'work-'))
  const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(TIMEOUT)])
  try {
    const raw = join(work, 'dub.ts')
    const [duration] = await Promise.all([
      durationOf(video, signal),
      download(stream, raw, signal, (share) => onProgress({ stage: 'sound', share: share * 0.75 }))
    ])
    let heard = 0
    const matched = (): void =>
      onProgress({ stage: 'match', share: 0.75 + 0.15 * Math.min(heard++ / PROBES, 1) })
    matched()
    const dub = await soundIn(input(raw), signal)
    const pieces = await align(duration, dub, async (from, length) => {
      const range = ['-ss', from.toFixed(3), '-t', length.toFixed(3)]
      const sound = await soundIn([...range, ...input(video)], signal)
      matched()
      return sound
    })
    if (!pieces) throw new NoMatch(`Озвучка «${name}» не подходит к этому видео`)
    const ready = join(work, 'track.mka')
    await ffmpeg(
      [
        ...input(raw),
        ...['-filter_complex', filterFor(pieces, duration), '-map', '[out]'],
        ...['-c:a', 'aac', '-b:a', '192k'],
        ...['-metadata:s:a:0', `title=${name}`, '-metadata:s:a:0', 'language=rus', ready]
      ],
      { signal },
      (at) => onProgress({ stage: 'track', share: 0.9 + 0.1 * Math.min(at / duration, 1) })
    )
    await rename(ready, track)
  } finally {
    controller.abort()
    await rm(work, { recursive: true, force: true, maxRetries: 5 }).catch(console.warn)
  }
  await prune().catch(console.warn)
}

interface Making {
  job: Promise<void>
  controller: AbortController
  waiting: Map<string, { onProgress: OnProgress; leave: () => void }>
}

const making = new Map<string, Making>()

/** The dub cut and stretched to follow the video, as a separate file; null when cancelled */
export async function dubTrack(
  caller: string,
  request: DubRequest,
  onProgress: OnProgress
): Promise<string | null> {
  const id = createHash('sha1').update(`${request.video}\n${request.page}`).digest('hex')
  const track = join(folder, `${id}.mka`)
  if (existsSync(track)) {
    await utimes(track, new Date(), new Date())
    return track
  }
  let running = making.get(id)
  if (!running) {
    const waiting: Making['waiting'] = new Map()
    const controller = new AbortController()
    const tell: OnProgress = (progress) => waiting.forEach((w) => w.onProgress(progress))
    const job = make(request, track, controller, tell).finally(() => {
      if (making.get(id)?.job === job) making.delete(id)
    })
    running = { job, controller, waiting }
    making.set(id, running)
  }
  const { job, waiting } = running
  const left = new Promise<null>((resolve) =>
    waiting.set(caller, { onProgress, leave: () => resolve(null) })
  )
  return Promise.race([job.then(() => track), left])
}

/** The same track may be wanted by the player and by a save, so it stops with the last of them */
export function cancelDub(caller: string): void {
  for (const [id, { controller, waiting }] of making) {
    const own = waiting.get(caller)
    if (!own) continue
    own.leave()
    waiting.delete(caller)
    if (waiting.size) continue
    making.delete(id)
    controller.abort()
  }
}
