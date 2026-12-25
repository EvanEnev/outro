type Raw = Record<string, unknown>

export const migrations: Array<(c: Raw) => Raw> = [
  (c) => ({ ...c, contentLanguage: c.contentLanguage ?? c.language })
]

export const CURRENT_VERSION = migrations.length
