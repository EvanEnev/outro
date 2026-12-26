import { BrowserWindow, ipcMain } from 'electron'
import { configSchema } from '../../shared/config'
import { getConfig, patchConfig } from '../services/config'

export function registerConfigIpc(): void {
  ipcMain.handle('config:get', () => getConfig())

  ipcMain.handle('config:set', (_e, patch: unknown) => {
    const next = patchConfig(configSchema.partial().parse(patch))
    BrowserWindow.getAllWindows().forEach((w) => w.webContents.send('config:changed', next))
    return next
  })
}
