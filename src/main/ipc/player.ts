import { dialog, ipcMain } from 'electron'
import { readFile } from 'fs/promises'
import { playRequestSchema, VIDEO_EXTENSIONS } from '../../shared/player'
import { play, playerLog, skipIntros } from '../services/player'
import { executable, listPlayers } from '../services/players'

export function registerPlayerIpc(): void {
  ipcMain.handle('player:pickFile', async (_e, kind: 'video' | 'player') => {
    const { filePaths } = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters:
        kind === 'video'
          ? [
              { name: VIDEO_EXTENSIONS.join(', '), extensions: VIDEO_EXTENSIONS },
              { name: '*', extensions: ['*'] }
            ]
          : []
    })
    return filePaths[0] ? executable(filePaths[0]) : null
  })

  ipcMain.handle('player:list', () => listPlayers())

  ipcMain.handle('player:log', async () =>
    (await readFile(playerLog, 'utf8').catch(() => '')).slice(-20_000)
  )

  ipcMain.handle('player:skipIntros', (_e, key: string, anime: number, episode: number) =>
    skipIntros(key, Number(anime), Number(episode))
  )

  ipcMain.handle('player:play', (e, request: unknown) => {
    const valid = playRequestSchema.parse(request)
    const send = (channel: string, ...args: unknown[]): void => {
      if (!e.sender.isDestroyed()) e.sender.send(channel, valid.key, ...args)
    }
    return play(
      valid,
      (...progress) => send('player:progress', ...progress),
      () => send('player:ended')
    )
  })
}
