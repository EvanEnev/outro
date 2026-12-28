import { app, ipcMain, shell } from 'electron'
import { autoUpdater } from 'electron-updater'
import { RELEASES_URL } from '../../shared/updates'
import { getConfig } from '../services/config'

const isMac = process.platform === 'darwin'

async function findUpdate(): Promise<string | null> {
  if (!app.isPackaged || getConfig().offline) return null
  // macOS installs updates only into apps signed with an Apple certificate, and ours is not
  autoUpdater.autoDownload = !isMac
  const found = await autoUpdater.checkForUpdatesAndNotify()
  return found?.isUpdateAvailable ? found.updateInfo.version : null
}

export function registerUpdatesIpc(): void {
  const update = findUpdate().catch((e) => {
    console.error('[update]', e)
    return null
  })

  ipcMain.handle('update:get', () => update)

  ipcMain.handle('update:install', async () => {
    const version = await update
    if (!version) return
    if (isMac) {
      const file = `outro-${version}-${process.arch}.dmg`
      return shell.openExternal(`${RELEASES_URL}/download/v${version}/${file}`)
    }
    // Joins the download already running, reuses a finished one, or retries a failed one
    await autoUpdater.downloadUpdate()
    autoUpdater.quitAndInstall()
  })
}
