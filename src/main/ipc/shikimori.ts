import { ipcMain } from 'electron'
import { z } from 'zod'
import { finishLogin, isSignedIn, login, logout } from '../services/shikimori'

export function registerShikimoriIpc(): void {
  ipcMain.handle('shikimori:signedIn', () => isSignedIn())
  ipcMain.handle('shikimori:login', () => login())
  ipcMain.handle('shikimori:code', (_e, code: unknown) =>
    finishLogin(z.string().trim().min(1).parse(code))
  )
  ipcMain.handle('shikimori:logout', () => logout())
}
