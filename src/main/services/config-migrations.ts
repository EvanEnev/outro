type Raw = Record<string, unknown>

export const migrations: Array<(c: Raw) => Raw> = [
  (c) => ({ ...c, contentLanguage: c.contentLanguage ?? c.language }),
  ({ shikimoriSync = true, ...c }) => ({
    ...c,
    shikimoriWatched: shikimoriSync,
    shikimoriRatings: shikimoriSync,
    shikimoriPlanned: shikimoriSync
  })
]

export const CURRENT_VERSION = migrations.length
