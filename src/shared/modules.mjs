import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createServer } from 'vite'

// The app leaves timers for a minute ahead, and the tests must not wait for them
const later = globalThis.setTimeout
globalThis.setTimeout = (run, ms, ...args) => {
  const timer = later(run, ms, ...args)
  return ms >= 60_000 ? timer.unref() : timer
}

/** Loads the app's own modules in tests: with the aliases, and with a folder of its own instead of Electron */
export async function modules() {
  const userData = mkdtempSync(join(tmpdir(), 'outro-test-'))
  const stubs = {
    electron: `export const app = {
        getPath: () => ${JSON.stringify(userData)},
        getPreferredSystemLanguages: () => ['ru-RU']
      }
      export const net = { fetch }`,
    // The pauses between attempts
    'timers/promises': 'export const setTimeout = async () => {}'
  }
  const alias = { '@renderer': resolve('src/renderer/src') }
  for (const [name, code] of Object.entries(stubs)) {
    alias[name] = join(userData, `${name.replace('/', '-')}.mjs`)
    writeFileSync(alias[name], code)
  }
  const server = await createServer({
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    cacheDir: join(userData, 'vite'),
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
    resolve: { alias }
  })
  return {
    userData,
    load: (path) => server.ssrLoadModule(resolve('src', path)),
    /** The next load starts from scratch, like after a restart of the app */
    restart: () => server.moduleGraph.invalidateAll(),
    close: () => server.close()
  }
}
