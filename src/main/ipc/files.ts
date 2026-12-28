import { app, dialog, ipcMain, shell } from 'electron'
import { dubRequestSchema, saveRequestSchema, type DubProblem } from '../../shared/files'
import { cancelDub, dubTrack, NoMatch } from '../services/dub'
import { NoFfmpeg } from '../services/ffmpeg'
import { cancelSave, save } from '../services/saves'

const problemOf = (e: unknown): { problem: DubProblem } => {
  if (e instanceof NoFfmpeg) return { problem: 'no-ffmpeg' }
  if (e instanceof NoMatch) return { problem: 'no-match' }
  throw e
}

export function registerFilesIpc(): void {
  ipcMain.handle('files:dub', (e, id: string, request: unknown) =>
    dubTrack(id, dubRequestSchema.parse(request), (progress) => {
      if (!e.sender.isDestroyed()) e.sender.send('files:dubbing', id, progress)
    }).then((track) => ({ track }), problemOf)
  )

  ipcMain.handle('files:pickFolder', async () => {
    const { filePaths } = await dialog.showOpenDialog({
      defaultPath: app.getPath('downloads'),
      properties: ['openDirectory', 'createDirectory']
    })
    return filePaths[0] ?? null
  })

  ipcMain.handle('files:save', (e, request: unknown) => {
    const valid = saveRequestSchema.parse(request)
    return save(valid, (share) => {
      if (!e.sender.isDestroyed()) e.sender.send('files:progress', valid.id, share)
    }).then((file) => ({ file }), problemOf)
  })

  ipcMain.handle('files:cancel', (_e, id: string) => {
    cancelSave(id)
    cancelDub(id)
  })

  ipcMain.handle('files:show', (_e, file: string) => shell.showItemInFolder(file))
}
