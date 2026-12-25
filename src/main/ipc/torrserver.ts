import { ipcMain } from 'electron'
import { addTorrent } from '../services/torrserver'

export function registerTorrServerIpc(): void {
  ipcMain.handle('torrserver:add', (_e, link: string, info: Record<string, string>) =>
    addTorrent(link, info)
  )
}
