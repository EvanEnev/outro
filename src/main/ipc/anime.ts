import { ipcMain } from 'electron'
import { animeIds } from '../services/animeIds'

export function registerAnimeIpc(): void {
  ipcMain.handle('anime:ids', () => animeIds())
}
