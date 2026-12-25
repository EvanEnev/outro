import { ipcMain } from 'electron'
import { readStore, writeStore } from '../services/store'

export function registerStoreIpc(): void {
  ipcMain.on('store:get', (e, name: unknown) => {
    e.returnValue = readStore(name)
  })
  ipcMain.handle('store:set', (_e, name: unknown, text: unknown) => writeStore(name, text))
}
