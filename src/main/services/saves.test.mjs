import { after, before, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { modules } from '../../shared/modules.mjs'

const video = randomBytes(300_000)
const half = 150_000
let app, saves, server, source, folder, ranges, stuck

before(async () => {
  app = await modules()
  saves = await app.load('main/services/saves.ts')
  server = createServer((req, res) => {
    const from = Number(/bytes=(\d+)/.exec(req.headers.range)?.[1] ?? 0)
    ranges.push(from)
    if (stuck === 'broken') return res.writeHead(500).end()
    res.writeHead(206)
    if (stuck) res.write(video.subarray(from, half))
    else res.end(video.subarray(from))
    return undefined
  })
  await new Promise((done) => server.listen(0, '127.0.0.1', done))
  source = `http://127.0.0.1:${server.address().port}/stream/a.mkv`
})

after(async () => {
  server.closeAllConnections()
  server.close()
  await app.close()
})

beforeEach(() => {
  ranges = []
  stuck = false
  folder = mkdtempSync(join(app.userData, 'videos-'))
})

const until = async (check) => {
  for (let i = 0; i < 500 && !check(); i++) await new Promise((done) => setTimeout(done, 10))
  assert.ok(check(), 'не дождался')
}
const request = (file) => ({ id: 'a', file, size: video.length, source })
const startHalf = async (file) => {
  stuck = true
  const saving = saves.save(request(file), () => {})
  await until(() => existsSync(`${file}.part`) && statSync(`${file}.part`).size === half)
  return { saving }
}

test('сохранение: после закрытия приложения продолжается с того же места', async () => {
  const file = saves.targetFor(folder, 'a.mkv', false)
  const { saving } = await startHalf(file)
  saves.dropSaves()
  assert.equal(await saving, null)
  assert.equal(statSync(`${file}.part`).size, half)

  stuck = false
  assert.equal(await saves.save(request(file), () => {}), file)
  assert.deepEqual(ranges, [0, half])
  assert.ok(readFileSync(file).equals(video))
  assert.equal(existsSync(`${file}.part`), false)
  assert.equal(await saves.save(request(file), () => {}), file, 'готовый файл не качается снова')
  assert.equal(ranges.length, 2)
})

test('сохранение: перезагруженное окно забирает его себе, а не пишет в тот же файл вторым', async () => {
  const file = saves.targetFor(folder, 'a.mkv', false)
  const { saving } = await startHalf(file)
  stuck = false
  assert.equal(await saves.save(request(file), () => {}), file)
  assert.equal(await saving, null)
  assert.ok(readFileSync(file).equals(video))
})

test('сохранение: отмена удаляет начатый файл, и во время записи, и после остановки', async () => {
  const file = saves.targetFor(folder, 'a.mkv', false)
  const { saving } = await startHalf(file)
  await saves.cancelSave('a', file)
  assert.equal(await saving, null)
  assert.equal(existsSync(`${file}.part`), false)

  writeFileSync(`${file}.part`, 'часть')
  await saves.cancelSave('a', file)
  assert.equal(existsSync(`${file}.part`), false)
})

test('сохранение: после сбоя скачанная часть остаётся', async () => {
  const file = saves.targetFor(folder, 'a.mkv', false)
  writeFileSync(`${file}.part`, video.subarray(0, half))
  stuck = 'broken'
  await assert.rejects(
    saves.save(request(file), () => {}),
    /HTTP 500/
  )
  assert.equal(ranges.length, 5)
  assert.equal(statSync(`${file}.part`).size, half)
})

test('сохранение: чужой файл с тем же именем не перезаписывается', async () => {
  const file = saves.targetFor(folder, 'a.mkv', false)
  writeFileSync(file, 'чужой')
  assert.equal(await saves.save(request(file), () => {}), join(folder, 'a (2).mkv'))
  assert.equal(readFileSync(file, 'utf8'), 'чужой')
})

test('удаление: только то, что приложение сохранило само', async () => {
  const [own, other] = [join(folder, 'own.mkv'), join(folder, 'other.mkv')]
  writeFileSync(own, '')
  writeFileSync(other, '')
  mkdirSync(join(app.userData, 'store'), { recursive: true })
  const store = { state: { files: { 'a/1': { file: own } } } }
  writeFileSync(join(app.userData, 'store/downloads.json'), JSON.stringify(store))
  await saves.removeSaved([own, other])
  assert.equal(existsSync(own), false)
  assert.equal(existsSync(other), true)
})

test('место на диске: папки может ещё не быть', async () => {
  const free = await saves.freeSpace(join(folder, 'нет', 'такой'))
  assert.equal(typeof free, 'number')
  assert.ok(free > 0)
})
