import { app, net } from 'electron'
import { readFile, rename, stat, writeFile } from 'fs/promises'
import { join } from 'path'
import type { AnimeIds } from '../../shared/anime'
import { getConfig } from './config'

const SOURCE = 'https://raw.githubusercontent.com/Fribb/anime-lists/master/anime-list-mini.json'
const WEEK = 7 * 24 * 60 * 60 * 1000
const file = join(app.getPath('userData'), 'anime-ids.json')

interface Row {
  mal_id?: number
  themoviedb_id?: { tv?: number; movie?: number[] }
}

async function download(): Promise<void> {
  const res = await net.fetch(SOURCE, { signal: AbortSignal.timeout(30_000) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const ids: AnimeIds = {}
  for (const { mal_id: mal, themoviedb_id: tmdb } of (await res.json()) as Row[]) {
    const id = tmdb?.tv ?? tmdb?.movie?.[0]
    if (mal && id) ids[mal] = { type: tmdb?.tv ? 'tv' : 'movie', id }
  }
  if (!Object.keys(ids).length) throw new Error('в таблице нет номеров TMDB')
  await writeFile(file + '.tmp', JSON.stringify(ids))
  await rename(file + '.tmp', file)
}

async function load(): Promise<AnimeIds> {
  const age = await stat(file).then(
    (s) => Date.now() - s.mtimeMs,
    () => Infinity
  )
  const update = (): Promise<void> =>
    download().catch((e) => console.warn('Таблица аниме не обновилась:', e))
  // Forgotten, so that the age is checked again once the offline mode is off
  if (getConfig().offline) ids = undefined
  else if (age === Infinity) await update()
  else if (age > WEEK) void update()
  return readFile(file, 'utf8').then(JSON.parse, () => {
    // Without the internet on the first launch the table is asked for again later
    ids = undefined
    return {}
  })
}

let ids: Promise<AnimeIds> | undefined
export const animeIds = (): Promise<AnimeIds> => (ids ??= load())
