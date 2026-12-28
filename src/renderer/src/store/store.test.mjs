import { after, before, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { QueryClient } from '@tanstack/react-query'
import { modules } from '../../../shared/modules.mjs'

const HASH = 'a'.repeat(40)
const show = { id: 1, type: 'tv', title: 'Сериал', poster: null }
const season = {
  number: 1,
  name: null,
  episodes: 4,
  aired: 4,
  first: 1,
  start: null,
  source: { season: 1, offset: 0 }
}
const details = { ...show, background: null, logo: null, seasons: [season] }
const file = (id) => ({ id, path: `Show/Show.S01E0${id}.mkv`, length: 1e9 })
const ref = (episode) => ({ season: 1, episode })
const download = (id, rest) => ({
  item: show,
  episode: ref(id),
  file: `/video/${id}.mkv`,
  savedAt: id,
  hash: HASH,
  id,
  path: file(id).path,
  size: 1e9,
  mix: {},
  main: true,
  ...rest
})
const stream = (id) =>
  `http://127.0.0.1:8090/stream/Show.S01E0${id}.mkv?link=${HASH}&index=${id}&play`

let app, stores, disk, calls, on, free, online, saveFile

before(async () => {
  app = await modules()
})
after(() => app.close())

beforeEach(() => {
  stores = {}
  disk = new Set()
  calls = { save: [], cancel: [], play: [] }
  on = { progress: [], config: [] }
  free = 100e9
  online = true
  saveFile = async (request) => {
    disk.add(request.file)
    return { file: request.file }
  }
  globalThis.window = {
    addEventListener: () => {},
    electron: { process: { platform: 'linux' } },
    api: {
      online: async () => online,
      fetch: async () => ({
        status: 200,
        headers: {},
        body: JSON.stringify({ file_stats: [1, 2, 3, 4].map(file) })
      }),
      config: { onChange: (cb) => on.config.push(cb) },
      store: { get: (name) => stores[name] ?? null, set: (name, text) => (stores[name] = text) },
      files: {
        target: async (folder, name) => `${folder}/${name}`,
        save: (request) => {
          calls.save.push(request)
          return saveFile(request)
        },
        cancel: async (...args) => void calls.cancel.push(args),
        existing: async (paths) => paths.filter((path) => disk.has(path)),
        remove: async (paths) => paths.forEach((path) => disk.delete(path)),
        space: async () => free,
        keepImages: async () => {},
        onProgress: () => {}
      },
      player: {
        play: async (request) => {
          calls.play.push(request)
          return 'ok'
        },
        onProgress: (cb) => on.progress.push(cb),
        onEnded: () => {}
      }
    }
  }
})

/** The stores as after a start of the app; what was saved before stays in `stores` */
async function start(settings = {}) {
  app.restart()
  const load = (name) => app.load(`renderer/src/store/${name}.ts`)
  const [{ useSettings }, library, downloads, saving, watching, network] = [
    await load('settings'),
    await load('library'),
    await load('downloads'),
    await load('saving'),
    await load('watching'),
    await load('network')
  ]
  useSettings.setState({ contentLanguage: 'ru-RU', saveFolder: '/video', ...settings })
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
  client.setQueryData(['details', 'tv', 'ru-RU', 1], details)
  client.setQueryData(['episodes', 'ru-RU', 1, season.source, 4], [])
  return { useSettings, ...library, ...downloads, ...saving, ...watching, ...network, client }
}

const until = async (check) => {
  for (let i = 0; i < 300 && !check(); i++) await new Promise((done) => setTimeout(done, 5))
  assert.ok(check(), 'не дождался')
}

test('очередь: после перезапуска продолжается в тот же файл', async () => {
  const first = await start()
  saveFile = () => new Promise(() => {})
  await first.saveFiles(show, HASH, [
    { file: file(1), episode: ref(1) },
    { file: file(2), episode: ref(2) }
  ])
  await until(() => calls.save.length === 1)

  saveFile = async (request) => ({ file: request.file })
  const second = await start()
  second.followSaves(second.client)
  await until(() => Object.keys(second.useDownloads.getState().files).length === 2)
  assert.deepEqual(
    calls.save.map((request) => request.file),
    ['/video/Show.S01E01.mkv', '/video/Show.S01E01.mkv', '/video/Show.S01E02.mkv']
  )
  assert.deepEqual(second.useDownloads.getState().queue, {})
  assert.deepEqual(second.useSaves.getState(), {})
})

test('очередь: сбой останавливает файл, а повтор докачивает его', async () => {
  const { saveFiles, retrySaves, useSaves, useDownloads, followSaves, client } = await start()
  followSaves(client)
  const done = saveFile
  saveFile = async () => Promise.reject(new Error('TorrServer: HTTP 500'))
  await saveFiles(show, HASH, [{ file: file(1), episode: ref(1) }])
  await until(() => useSaves.getState()[`${HASH}/1`]?.stage === 'paused')
  assert.ok(useDownloads.getState().queue[`${HASH}/1`].target)

  saveFile = done
  retrySaves()
  await until(() => useDownloads.getState().files[`${HASH}/1`])
  assert.equal(calls.save[1].file, calls.save[0].file)
})

test('очередь: отмена остановленного файла передаёт, что удалить', async () => {
  const { saveFiles, cancelSaves, useSaves, useDownloads } = await start()
  saveFile = async () => Promise.reject(new Error('сбой'))
  await saveFiles(show, HASH, [{ file: file(1), episode: ref(1) }])
  await until(() => useSaves.getState()[`${HASH}/1`]?.stage === 'paused')
  cancelSaves([`${HASH}/1`])
  assert.deepEqual(calls.cancel, [[`${HASH}/1`, '/video/Show.S01E01.mkv']])
  assert.deepEqual(useDownloads.getState().queue, {})
})

test('очередь: не начинается, если на диске не хватит места', async () => {
  const { saveFiles, useSaves } = await start()
  free = 1.5e9
  await saveFiles(show, HASH, [
    { file: file(1), episode: ref(1) },
    { file: file(2), episode: ref(2) }
  ])
  assert.deepEqual(useSaves.getState(), {})
  assert.equal(calls.save.length, 0)
})

const watched = async (settings) => {
  const app = await start({ saveNext: 2, ...settings })
  app.followSaves(app.client)
  app.saveEntry({ item: show, episode: ref(1), source: stream(1), position: 0, duration: 100 })
  on.progress.forEach((cb) => cb('tv-1-s1e1', 95, 100))
  return app
}

test('следующие серии: скачиваются из той же раздачи, кроме уже скачанных', async () => {
  disk.add('/video/2.mkv')
  stores.downloads = JSON.stringify({
    version: 0,
    state: { files: { [`${HASH}/2`]: download(2) }, details: {}, episodes: {} }
  })
  const { useDownloads } = await watched()
  await until(() => useDownloads.getState().files[`${HASH}/3`])
  assert.deepEqual(
    calls.save.map((request) => request.source),
    [stream(3)]
  )
})

test('следующие серии: не занимают последние гигабайты и не качаются без настройки', async () => {
  free = 11e9 - 1
  await watched()
  await watched({ saveNext: 0 })
  await watched({ offline: true })
  await watched({ saveFolder: '' })
  await new Promise((done) => setTimeout(done, 100))
  assert.equal(calls.save.length, 0)
})

test('просмотр: с диска, а без файла — из раздачи', async () => {
  disk.add('/video/1.mkv')
  const { watcher, useDownloads, setTorrent } = await start()
  useDownloads.setState({ files: { [`${HASH}/1`]: download(1) } })
  setTorrent(show, HASH, 1)
  const { watch } = watcher(show, [season], true)
  watch(ref(1))
  await until(() => calls.play.length === 1)
  assert.equal(calls.play[0].source, '/video/1.mkv')

  disk.clear()
  watch(ref(1))
  await until(() => calls.play.length === 2)
  assert.equal(calls.play[1].source, stream(1))
})

test('удаление: серия дальше открывается из раздачи, а страница сериала не нужна', async () => {
  disk.add('/video/1.mkv')
  const { watcher, useDownloads, useLibrary, saveEntry, removeDownloads } = await start()
  useDownloads.setState({
    files: { [`${HASH}/1`]: download(1) },
    details: { 'tv-1': details },
    episodes: { 'tv-1-s1': [] }
  })
  const source = '/video/1.mkv'
  saveEntry({ item: show, episode: ref(1), source, position: 5, duration: 100 })
  assert.equal(await removeDownloads([download(1)]), true)
  const { files, details: pages, episodes } = useDownloads.getState()
  assert.deepEqual([files, pages, episodes], [{}, {}, {}])
  assert.equal(useLibrary.getState().history['tv-1-s1e1'].position, 5)
  watcher(show, [season], true).watch(ref(1))
  await until(() => calls.play.length === 1)
  assert.equal(calls.play[0].source, stream(1))
})

test('удаление: файл, который не удалился, остаётся в списке', async () => {
  disk.add('/video/1.mkv')
  const { useDownloads, removeDownloads } = await start()
  useDownloads.setState({ files: { [`${HASH}/1`]: download(1) } })
  window.api.files.remove = async () => {}
  assert.equal(await removeDownloads([download(1)]), false)
  assert.ok(useDownloads.getState().files[`${HASH}/1`])
})

test('офлайн: включается и выключается сам, а включённый вручную не трогает', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] })
  online = false
  const { followNetwork, useNetwork, useSettings, client } = await start()
  followNetwork(client)
  await until(() => useNetwork.getState().lost)
  online = true
  t.mock.timers.tick(15_000)
  await until(() => !useNetwork.getState().lost)
  assert.equal(useSettings.getState().offline, false)

  const manual = await start({ offline: true })
  let asked = 0
  window.api.online = async () => ++asked > 0
  manual.followNetwork(manual.client)
  t.mock.timers.tick(60_000)
  await new Promise((done) => setTimeout(done, 20))
  assert.equal(asked, 0)
  assert.equal(manual.useSettings.getState().offline, true)
})
