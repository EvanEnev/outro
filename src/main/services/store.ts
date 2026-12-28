import { app } from 'electron'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'

const nameSchema = z.enum([
  'library',
  'shikimori',
  'letterboxd',
  'myshows',
  'kinopoisk',
  'downloads'
])
const folder = join(app.getPath('userData'), 'store')
const fileOf = (name: unknown): string => join(folder, `${nameSchema.parse(name)}.json`)

export function readStore(name: unknown): string | null {
  const file = fileOf(name)
  if (!existsSync(file)) return null
  const text = readFileSync(file, 'utf8')
  try {
    JSON.parse(text)
    return text
  } catch (e) {
    console.error(`${file} не прочитан, файл сохранён как .broken:`, e)
    renameSync(file, file + '.broken')
    return null
  }
}

export function writeStore(name: unknown, text: unknown): void {
  const file = fileOf(name)
  mkdirSync(folder, { recursive: true })
  writeFileSync(file + '.tmp', z.string().parse(text), { mode: 0o600 })
  renameSync(file + '.tmp', file)
}
