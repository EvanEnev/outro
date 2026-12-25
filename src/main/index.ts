import { app, shell, BrowserWindow } from 'electron'
import { autoUpdater } from 'electron-updater'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { registerAnimeIpc } from './ipc/anime'
import { registerConfigIpc } from './ipc/config'
import { registerHttpIpc } from './ipc/http'
import { registerPlayerIpc } from './ipc/player'
import { registerShikimoriIpc } from './ipc/shikimori'
import { registerStoreIpc } from './ipc/store'
import { registerTorrServerIpc } from './ipc/torrserver'
import { stopPlayer } from './services/player'
import { answerProxyLogin, applyProxy } from './services/proxy'

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    name: 'main',
    windowStatePersistence: true,
    width: 1280,
    height: 800,
    minWidth: 860,
    minHeight: 560,
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    if (/^https?:\/\//.test(details.url)) shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

if (app.isPackaged && !app.requestSingleInstanceLock()) app.exit()

app.on('second-instance', () => {
  const [window] = BrowserWindow.getAllWindows()
  if (window?.isMinimized()) window.restore()
  window?.focus()
})

app.whenReady().then(async () => {
  registerAnimeIpc()
  registerConfigIpc()
  registerHttpIpc()
  registerPlayerIpc()
  registerShikimoriIpc()
  registerStoreIpc()
  registerTorrServerIpc()
  electronApp.setAppUserModelId('io.github.evanenev.outro')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  answerProxyLogin()
  await applyProxy()
  createWindow()
  if (app.isPackaged) autoUpdater.checkForUpdatesAndNotify().catch(console.error)

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('will-quit', stopPlayer)
