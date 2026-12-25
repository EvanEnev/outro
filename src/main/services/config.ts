import { app } from 'electron'
import { dirname, join } from 'path'
import { copyFileSync, existsSync, readFileSync, renameSync, writeFileSync } from 'fs'
import { configFor, configSchema, type Config } from '../../shared/config'
import { mkdirSync } from 'node:fs'
import { CURRENT_VERSION, migrations } from './config-migrations'

const file = join(app.getPath('userData'), 'config.json')

function write(cfg: Config): void {
  mkdirSync(dirname(file), { recursive: true })
  const tmp = file + '.tmp'
  writeFileSync(tmp, JSON.stringify({ version: CURRENT_VERSION, ...cfg }, null, 2))
  renameSync(tmp, file)
}

function reset(): Config {
  const cfg = configFor(app.getPreferredSystemLanguages()[0] ?? '')
  write(cfg)
  return cfg
}

function load(): Config {
  if (!existsSync(file)) return reset()

  let raw: Record<string, unknown>
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, 'utf8'))
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      throw new Error('корень конфига не объект')
    }
    raw = parsed as Record<string, unknown>
  } catch (e) {
    console.error('config.json не прочитан, файл сохранён как .broken:', e)
    copyFileSync(file, file + '.broken')
    return reset()
  }

  const from = typeof raw.version === 'number' ? raw.version : 0

  if (from > CURRENT_VERSION) {
    console.warn(`config.json версии ${from}, приложение знает до ${CURRENT_VERSION}`)
    return configSchema.parse(raw)
  }

  let migrated = raw
  for (let v = from; v < CURRENT_VERSION; v++) migrated = migrations[v](migrated)
  const cfg = configSchema.parse(migrated)

  if (from < CURRENT_VERSION) {
    copyFileSync(file, `${file}.v${from}.bak`)
    write(cfg)
  }
  return cfg
}

let config: Config | undefined

// The system language is only known after the app is ready, so the file is not read on import
export const getConfig = (): Config => (config ??= load())

export function patchConfig(patch: Partial<Config>): Config {
  config = configSchema.parse({ ...getConfig(), ...patch })
  write(config)
  return config
}
