import { app } from 'electron'
import { execFile } from 'child_process'
import { randomUUID } from 'crypto'
import { existsSync } from 'fs'
import { connect, createServer, type AddressInfo } from 'net'
import { homedir } from 'os'
import { basename, delimiter, join } from 'path'
import { createInterface } from 'readline'
import { fileURLToPath } from 'url'
import { promisify } from 'util'
import type { Player, PlayRequest } from '../../shared/player'

export interface Status {
  position: number
  duration: number
  fullscreen?: boolean
}

export interface Launch {
  args: string[]
  read?: () => Promise<Status | undefined>
  socket?: string
  confirms?: boolean
}

const { platform, env } = process
const TIMEOUT = 2000

const KNOWN: Partial<Record<NodeJS.Platform, Record<string, string[]>>> = {
  linux: {
    mpv: ['mpv', 'io.mpv.Mpv'],
    VLC: ['vlc', 'org.videolan.VLC'],
    Haruna: ['haruna', 'org.kde.haruna'],
    Celluloid: ['celluloid', 'io.github.celluloid_player.Celluloid'],
    Clapper: ['clapper', 'com.github.rafostar.Clapper'],
    SMPlayer: ['smplayer', 'info.smplayer.SMPlayer']
  },
  win32: {
    mpv: ['mpv', 'mpv/mpv'],
    'mpv.net': ['mpvnet', 'mpv.net/mpvnet'],
    VLC: ['VideoLAN/VLC/vlc'],
    'MPC-HC': ['MPC-HC/mpc-hc64', 'K-Lite Codec Pack/MPC-HC64/mpc-hc64'],
    'MPC-BE': ['MPC-BE/mpc-be64', 'MPC-BE x64/mpc-be64'],
    PotPlayer: ['DAUM/PotPlayer/PotPlayerMini64']
  },
  darwin: {
    mpv: ['mpv', 'mpv.app/Contents/MacOS/mpv'],
    IINA: ['IINA.app/Contents/MacOS/iina-cli'],
    VLC: ['VLC.app/Contents/MacOS/VLC']
  }
}

const FOLDERS: Partial<Record<NodeJS.Platform, (string | undefined)[]>> = {
  linux: ['/var/lib/flatpak/exports/bin', join(homedir(), '.local/share/flatpak/exports/bin')],
  win32: [env['ProgramFiles'], env['ProgramFiles(x86)']],
  darwin: ['/opt/homebrew/bin', '/usr/local/bin', '/Applications', join(homedir(), 'Applications')]
}

export function listPlayers(): Player[] {
  const folders = [...(env.PATH ?? '').split(delimiter), ...(FOLDERS[platform] ?? [])]
  const extension = platform === 'win32' ? '.exe' : ''
  return Object.entries(KNOWN[platform] ?? {}).flatMap(([name, files]) => {
    const path = files
      .flatMap((file) => folders.map((folder) => folder && join(folder, file + extension)))
      .find((candidate) => candidate && existsSync(candidate))
    return path ? [{ name, path }] : []
  })
}

export const executable = (path: string): string => {
  if (!path.endsWith('.app')) return path
  const name = basename(path, '.app')
  return join(path, 'Contents/MacOS', name === 'IINA' ? 'iina-cli' : name)
}

const freePort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const server = createServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo
      server.close(() => resolve(port))
    })
  })

let launches = 0

function mpv(player: string, { source, title, start }: PlayRequest, fullscreen: boolean): Launch {
  const name = `outro-mpv-${process.pid}-${++launches}`
  const socket =
    platform === 'win32' ? `\\\\.\\pipe\\${name}` : join(app.getPath('temp'), `${name}.sock`)
  const options = [
    `--input-ipc-server=${socket}`,
    `--force-media-title=${title}`,
    `--start=${start}`,
    '--no-resume-playback',
    '--force-window=immediate',
    '--quiet',
    ...(fullscreen ? ['--fullscreen'] : []),
    ...(env.HYPRLAND_INSTANCE_SIGNATURE ? ['--target-colorspace-hint=no'] : [])
  ]

  const read = (): Promise<Status | undefined> =>
    new Promise((resolve) => {
      const values: Record<number, unknown> = {}
      const ipc = connect(socket)
      ipc.setTimeout(TIMEOUT, () => ipc.destroy())
      ipc.on('error', () => {})
      ipc.on('close', () => resolve(undefined))
      ipc.once('connect', () => {
        const lines = createInterface({ input: ipc })
        lines.on('error', () => {})
        lines.on('line', (line) => {
          const { request_id: id, data } = JSON.parse(line)
          if (!id) return
          values[id] = data
          if (id < 4) return
          const { 1: path, 2: position, 3: duration, 4: isFullscreen } = values
          if (path === source && typeof position === 'number' && typeof duration === 'number') {
            resolve({ position, duration, fullscreen: isFullscreen === true })
          }
          ipc.destroy()
        })
        ;['path', 'time-pos', 'duration', 'fullscreen'].forEach((property, i) =>
          ipc.write(
            JSON.stringify({ command: ['get_property', property], request_id: i + 1 }) + '\n'
          )
        )
      })
    })

  return /^iina/i.test(basename(player))
    ? { args: ['--no-stdin', '--keep-running', source, '--', ...options], read, socket }
    : { args: [...options, '--', source], read, socket, confirms: true }
}

const get = async (url: string, headers?: Record<string, string>): Promise<Response> =>
  fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT) })

async function vlc({ source, title, start }: PlayRequest, fullscreen: boolean): Promise<Launch> {
  const port = await freePort()
  const password = randomUUID()
  const authorization = `Basic ${Buffer.from(`:${password}`).toString('base64')}`
  let opened: number | undefined
  return {
    args: [
      '--no-one-instance',
      '--extraintf=http',
      '--http-host=127.0.0.1',
      `--http-port=${port}`,
      `--http-password=${password}`,
      `--start-time=${start}`,
      `--meta-title=${title}`,
      ...(fullscreen ? ['--fullscreen'] : []),
      source
    ],
    read: async () => {
      const res = await get(`http://127.0.0.1:${port}/requests/status.json`, { authorization })
      const { time, length, currentplid, fullscreen } = await res.json()
      if (!(length > 0)) return undefined
      opened ??= currentplid
      if (currentplid !== opened) return undefined
      return { position: time, duration: length, fullscreen: Boolean(fullscreen) }
    }
  }
}

async function mpc({ source, start }: PlayRequest): Promise<Launch> {
  const port = await freePort()
  return {
    args: [source, '/new', '/webport', `${port}`, '/start', `${Math.round(start * 1000)}`],
    read: async () => {
      const page = await (await get(`http://127.0.0.1:${port}/variables.html`)).text()
      const seconds = (id: string): number =>
        Number(new RegExp(`id="${id}">(\\d+)<`).exec(page)?.[1] ?? 0) / 1000
      const duration = seconds('duration')
      return duration ? { position: seconds('position'), duration } : undefined
    }
  }
}

const run = promisify(execFile)
const PATH = '/org/mpris/MediaPlayer2'
const PROPERTIES = 'org.freedesktop.DBus.Properties'
const WINDOW = 'org.mpris.MediaPlayer2'
const PLAYER = 'org.mpris.MediaPlayer2.Player'

const call = async (...args: string[]): Promise<string> =>
  (await run('busctl', ['--user', '--json=short', '--timeout=2', 'call', ...args])).stdout

function mpris({ source, start }: PlayRequest, fullscreen: boolean): Launch {
  let found: string | undefined
  let expanded = !fullscreen
  let sought = start === 0

  const status = async (name: string): Promise<Status | undefined> => {
    const [player] = JSON.parse(await call(name, PATH, PROPERTIES, 'GetAll', 's', PLAYER)).data
    const track = player.Metadata?.data ?? {}
    const url: string = track['xesam:url']?.data ?? ''
    if ((url.startsWith('file:') ? fileURLToPath(url) : url) !== source) return undefined
    const duration = Number(track['mpris:length']?.data ?? 0) / 1e6
    if (!duration) return undefined
    if (!sought) {
      sought = true
      const id = track['mpris:trackid']?.data
      await call(name, PATH, PLAYER, 'SetPosition', 'ox', id, `${Math.round(start * 1e6)}`)
    }
    if (!expanded) {
      expanded = true
      const value = ['ssv', WINDOW, 'Fullscreen', 'b', 'true']
      await call(name, PATH, PROPERTIES, 'Set', ...value).catch(() => {})
    }
    const position = Number(player.Position?.data ?? 0) / 1e6
    if (duration - position > 10) return { position, duration }
    const window = await call(name, PATH, PROPERTIES, 'Get', 'ss', WINDOW, 'Fullscreen').catch(
      () => '{}'
    )
    return { position, duration, fullscreen: JSON.parse(window).data?.[0]?.data === true }
  }

  return {
    args: [source],
    read: async () => {
      if (found) {
        const current = await status(found).catch(() => undefined)
        if (!current) found = undefined
        return current
      }
      const bus = 'org.freedesktop.DBus'
      const [names] = JSON.parse(await call(bus, '/org/freedesktop/DBus', bus, 'ListNames')).data
      for (const name of names.filter((n: string) => n.startsWith('org.mpris.MediaPlayer2.'))) {
        const current = await status(name).catch(() => undefined)
        if (!current) continue
        found = name
        return current
      }
      return undefined
    }
  }
}

export async function prepare(
  player: string,
  request: PlayRequest,
  fullscreen: boolean
): Promise<Launch> {
  const name = basename(player)
  if (/^(mpv|iina)/i.test(name)) return mpv(player, request, fullscreen)
  if (/^vlc/i.test(name)) return vlc(request, fullscreen)
  if (/^mpc-(hc|be)/i.test(name)) return mpc(request)
  return platform === 'linux' ? mpris(request, fullscreen) : { args: [request.source] }
}
