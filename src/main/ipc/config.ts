import { BrowserWindow, ipcMain } from 'electron'
import { configSchema } from '../../shared/config'
import { getConfig, patchConfig } from '../services/config'
import { applyProxy } from '../services/proxy'

export function registerConfigIpc(): void {
  ipcMain.handle('config:get', () => getConfig())

  ipcMain.handle('config:set', async (_e, patch: unknown) => {
    const valid = configSchema.partial().parse(patch)
    const next = patchConfig(valid)
    if (Object.keys(valid).some((field) => field.startsWith('proxy'))) await applyProxy()
    BrowserWindow.getAllWindows().forEach((w) => w.webContents.send('config:changed', next))
    return next
  })
}
