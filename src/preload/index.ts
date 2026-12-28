import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import type { AnimeIds } from '../shared/anime'
import type { Config } from '../shared/config'
import type { DubProblem, DubProgress, DubRequest, SaveRequest } from '../shared/files'
import type { Player, PlayRequest, PlayResult, Tracks } from '../shared/player'

export const api = {
  fetch: (
    url: string,
    opts?: RequestInit,
    timeout?: number
  ): Promise<{ status: number; headers: Record<string, string>; body: string }> =>
    ipcRenderer.invoke('http:fetch', url, opts, timeout),
  /** Whether the internet works, not just the local network */
  online: (): Promise<boolean> => ipcRenderer.invoke('http:online'),
  config: {
    get: (): Promise<Config> => ipcRenderer.invoke('config:get'),
    set: (patch: Partial<Config>): Promise<Config> => ipcRenderer.invoke('config:set', patch),
    onChange: (cb: (c: Config) => void): (() => void) => {
      const handler = (_e: unknown, c: Config): void => cb(c)
      ipcRenderer.on('config:changed', handler)
      return () => ipcRenderer.removeListener('config:changed', handler)
    }
  },
  store: {
    get: (name: string): string | null => ipcRenderer.sendSync('store:get', name),
    set: (name: string, text: string): Promise<void> => ipcRenderer.invoke('store:set', name, text)
  },
  addTorrent: (link: string, info: Record<string, string>): Promise<{ hash: string }> =>
    ipcRenderer.invoke('torrserver:add', link, info),
  animeIds: (): Promise<AnimeIds> => ipcRenderer.invoke('anime:ids'),
  shikimori: {
    signedIn: (): Promise<boolean> => ipcRenderer.invoke('shikimori:signedIn'),
    login: (): Promise<void> => ipcRenderer.invoke('shikimori:login'),
    code: (code: string): Promise<void> => ipcRenderer.invoke('shikimori:code', code),
    logout: (): Promise<void> => ipcRenderer.invoke('shikimori:logout')
  },
  update: {
    get: (): Promise<string | null> => ipcRenderer.invoke('update:get'),
    install: (): Promise<void> => ipcRenderer.invoke('update:install')
  },
  files: {
    dub: async (
      own: string,
      request: DubRequest,
      onProgress: (progress: DubProgress) => void
    ): Promise<{ track?: string | null; problem?: DubProblem }> => {
      const handler = (_e: unknown, id: string, progress: DubProgress): void => {
        if (id === own) onProgress(progress)
      }
      ipcRenderer.on('files:dubbing', handler)
      try {
        return await ipcRenderer.invoke('files:dub', own, request)
      } finally {
        ipcRenderer.removeListener('files:dubbing', handler)
      }
    },
    pickFolder: (): Promise<string | null> => ipcRenderer.invoke('files:pickFolder'),
    save: (request: SaveRequest): Promise<{ file?: string | null; problem?: DubProblem }> =>
      ipcRenderer.invoke('files:save', request),
    /** A free name in the folder for `save` */
    target: (folder: string, name: string, merged: boolean): Promise<string> =>
      ipcRenderer.invoke('files:target', folder, name, merged),
    cancel: (id: string, file?: string): Promise<void> =>
      ipcRenderer.invoke('files:cancel', id, file),
    /** Free bytes on the disk with this path */
    space: (path: string): Promise<number> => ipcRenderer.invoke('files:space', path),
    /** Deletes saved files for good */
    remove: (files: string[]): Promise<void> => ipcRenderer.invoke('files:remove', files),
    /** All the images to have without the network; the others are deleted */
    keepImages: (urls: string[]): Promise<void> => ipcRenderer.invoke('files:keepImages', urls),
    /** Those of the files that are still on the disk */
    existing: (files: string[]): Promise<string[]> => ipcRenderer.invoke('files:existing', files),
    show: (file: string): Promise<void> => ipcRenderer.invoke('files:show', file),
    onProgress: (cb: (id: string, share: number) => void): void => {
      ipcRenderer.on('files:progress', (_e, id, share) => cb(id, share))
    }
  },
  player: {
    pickFile: (kind: 'video' | 'player'): Promise<string | null> =>
      ipcRenderer.invoke('player:pickFile', kind),
    list: (): Promise<Player[]> => ipcRenderer.invoke('player:list'),
    play: (request: PlayRequest): Promise<PlayResult> => ipcRenderer.invoke('player:play', request),
    log: (): Promise<string> => ipcRenderer.invoke('player:log'),
    skipIntros: (key: string, anime: number, episode: number): Promise<void> =>
      ipcRenderer.invoke('player:skipIntros', key, anime, episode),
    onProgress: (
      cb: (key: string, position: number, duration: number, tracks?: Tracks) => void
    ): void => {
      ipcRenderer.on('player:progress', (_e, key, position, duration, tracks) =>
        cb(key, position, duration, tracks)
      )
    },
    onEnded: (cb: (key: string) => void): void => {
      ipcRenderer.on('player:ended', (_e, key) => cb(key))
    }
  }
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}
