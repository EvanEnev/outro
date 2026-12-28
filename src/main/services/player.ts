import { app } from 'electron'
import { spawn, type ChildProcess } from 'child_process'
import { appendFileSync, closeSync, openSync, rmSync, writeFileSync } from 'fs'
import { basename, join } from 'path'
import { setTimeout as sleep } from 'timers/promises'
import type { PlayRequest, PlayResult, Tracks } from '../../shared/player'
import { getSkips, type Interval } from './aniskip'
import { getConfig } from './config'
import { listPlayers, prepare, type Launch, type Status } from './players'

interface Playing {
  child: ChildProcess
  key: string
  socket?: string
  anime?: { id: number; episode: number }
}

let current: Playing | undefined
let fullscreen = false

export const playerLog = join(app.getPath('userData'), 'player.log')

const START_TIMEOUT = 60_000

const END = 5

function launch(player: string, args: string[]): ChildProcess {
  const line = (text: string): void => {
    console.log('[player]', text)
    appendFileSync(playerLog, `${text}\n`)
  }
  writeFileSync(playerLog, '')
  line(`${new Date().toISOString()} ${player} ${args.join(' ')}`)

  const log = openSync(playerLog, 'a')
  const child = spawn(player, args, { stdio: ['ignore', log, log] })
  closeSync(log)
  child.once('error', (e) => line(String(e)))
  child.once('exit', (code, signal) => line(`завершился: ${signal ?? code}`))
  return child
}

function dropSocket(socket?: string): void {
  if (socket && process.platform !== 'win32') rmSync(socket, { force: true })
}

export function stopPlayer(): void {
  if (!current) return
  const { child, socket } = current
  child.kill(/^mpv/i.test(basename(child.spawnfile)) ? 'SIGKILL' : 'SIGTERM')
  dropSocket(socket)
}

export function skipIntros(key: string, id: number, episode: number): void {
  if (current?.key === key && !getConfig().offline) current.anime = { id, episode }
}

type OnProgress = (position: number, duration: number, tracks?: Tracks) => void

async function follow(
  playing: Playing,
  read: NonNullable<Launch['read']>,
  seek: Launch['seek'],
  start: number,
  onOpen: () => void,
  onProgress: OnProgress
): Promise<boolean> {
  const { child } = playing
  let skips: Interval[] = []
  let last: Status | undefined
  let reported: Status | undefined
  let reached = false
  let seen: Status | undefined
  let still = 0
  let ended = false
  for (let lost = 0; current === playing && lost < 10;) {
    const status = await read().catch(() => undefined)
    const exited = child.exitCode !== null || child.signalCode !== null
    lost = status || !exited ? 0 : lost + 1

    if (status) {
      onOpen()
      reached ||= status.position >= start - 5
      const finished = last && last.position > last.duration * 0.9
      if (reached && !(finished && status.position < last!.position)) last = status
    }
    if (last && last !== reported) {
      if (!status || Math.abs(last.position - (reported?.position ?? 0)) >= 5) {
        reported = last
        onProgress(last.position, last.duration, last.tracks)
      }
    }

    if (status && playing.anime) {
      const { id, episode } = playing.anime
      playing.anime = undefined
      void getSkips(id, episode, status.duration).then(
        (found) => (skips = found),
        (e) => console.warn('[aniskip]', e)
      )
    }
    const skip =
      status && skips.find(([from, to]) => status.position >= from && status.position < to - END)
    if (skip) {
      skips = skips.filter((s) => s !== skip)
      await seek?.(Math.min(skip[1], status.duration - END / 2)).catch(console.warn)
    }

    if (seen && seen.duration - seen.position < END) {
      still = !status || status.position === seen.position ? still + 1 : 0
      ended = still === 3 || (status ? status.position < END : exited)
    }
    if (ended) {
      fullscreen = seen?.fullscreen ?? false
      break
    }
    seen = status ?? seen
    await sleep(1000)
  }
  if (last && last !== reported) onProgress(last.position, last.duration, last.tracks)
  return ended
}

export async function play(
  request: PlayRequest,
  onProgress: OnProgress,
  onEnded: () => void
): Promise<PlayResult> {
  stopPlayer()
  const player = getConfig().playerPath || listPlayers()[0]?.path || 'mpv'
  const { args, read, seek, socket, confirms } = await prepare(player, request, fullscreen)
  fullscreen = false
  const child = launch(player, args)
  const playing: Playing = { child, key: request.key, socket }
  current = playing

  return new Promise((resolve) => {
    if (read) {
      void follow(playing, read, seek, request.start, () => resolve('ok'), onProgress).then(
        (ended) => ended && onEnded()
      )
    }
    if (confirms) setTimeout(() => resolve('stalled'), START_TIMEOUT)
    else child.once('spawn', () => setTimeout(() => resolve('ok'), 1500))

    child.once('error', () => resolve('no-player'))
    child.once('exit', (code) => {
      dropSocket(socket)
      resolve(confirms || code !== 0 ? 'failed' : 'ok')
    })
  })
}
