import { app } from 'electron'
import { dirname, join } from 'path'
import { copyFileSync, existsSync, readFileSync, renameSync, writeFileSync } from 'fs'
import { configSchema, defaultConfig, type Config } from '../../shared/config'
import { mkdirSync } from 'node:fs'
import { CURRENT_VERSION, migrations } from './config-migrations'

const file = join(app.getPath('userData'), 'config.json')

function write(cfg: Config): void {
  mkdirSync(dirname(file), { recursive: true })
  const tmp = file + '.tmp'
  writeFileSync(tmp, JSON.stringify({ version: CURRENT_VERSION, ...cfg }, null, 2))
  renameSync(tmp, file)
}

function load(): Config {
  if (!existsSync(file)) {
    write(defaultConfig)
    return defaultConfig
  }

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
    write(defaultConfig)
    return defaultConfig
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

let config: Config = load()

export const getConfig = (): Config => config

export function patchConfig(patch: Partial<Config>): Config {
  config = configSchema.parse({ ...config, ...patch })
  write(config)
  return config
}
