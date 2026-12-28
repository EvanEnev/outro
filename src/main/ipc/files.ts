import { app, dialog, ipcMain, shell } from 'electron'
import { existsSync } from 'fs'
import { z } from 'zod'
import { dubRequestSchema, saveRequestSchema, type DubProblem } from '../../shared/files'
import { getConfig } from '../services/config'
import { cancelDub, dubTrack, NoMatch } from '../services/dub'
import { NoFfmpeg } from '../services/ffmpeg'
import { keepImages } from '../services/images'
import { cancelSave, freeSpace, removeSaved, save, targetFor } from '../services/saves'

const problemOf = (e: unknown): { problem: DubProblem } => {
  if (e instanceof NoFfmpeg) return { problem: 'no-ffmpeg' }
  if (e instanceof NoMatch) return { problem: 'no-match' }
  throw e
}

const paths = z.array(z.string())

export function registerFilesIpc(): void {
  ipcMain.handle('files:dub', (e, id: string, request: unknown) =>
    dubTrack(id, dubRequestSchema.parse(request), (progress) => {
      if (!e.sender.isDestroyed()) e.sender.send('files:dubbing', id, progress)
    }).then((track) => ({ track }), problemOf)
  )

  ipcMain.handle('files:pickFolder', async () => {
    const { filePaths } = await dialog.showOpenDialog({
      defaultPath: getConfig().saveFolder || app.getPath('downloads'),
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

  ipcMain.handle('files:target', (_e, folder: string, name: string, merged: boolean) =>
    targetFor(folder, name, merged)
  )

  ipcMain.handle('files:cancel', (_e, id: string, file?: string) => {
    cancelDub(id)
    return cancelSave(id, file)
  })

  ipcMain.handle('files:space', (_e, path: string) => freeSpace(path))

  ipcMain.handle('files:remove', (_e, files: unknown) => removeSaved(paths.parse(files)))

  ipcMain.handle('files:keepImages', (_e, urls: unknown) => keepImages(paths.parse(urls)))

  ipcMain.handle('files:existing', (_e, files: string[]) => files.filter((f) => existsSync(f)))

  ipcMain.handle('files:show', (_e, file: string) => shell.showItemInFolder(file))
}
