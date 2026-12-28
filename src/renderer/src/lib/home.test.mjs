import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { modules } from '../../../shared/modules.mjs'

const film = (id) => ({ id, type: 'movie', title: `m${id}`, poster: null })
const show = { id: 1, type: 'tv', title: 't1', poster: null }
const entry = (item, position, updatedAt, episode) => ({
  item,
  episode,
  position,
  updatedAt,
  duration: 100,
  source: '/x.mkv'
})
const seasons = [
  { number: 0, episodes: 5, aired: 5, first: 1 },
  { number: 1, episodes: 2, aired: 2, first: 1 },
  { number: 2, episodes: 1, aired: 1, first: 1 }
]

let app
let home
before(async () => {
  app = await modules()
  home = await app.load('renderer/src/lib/home.ts')
})
after(() => app.close())

test('главная: досмотренный до последней вышедшей серии сериал ждёт следующую', () => {
  const upTo = (season, episode, position) => ({
    x: entry(show, position, 1, { season, episode })
  })
  assert.equal(home.caughtUp(upTo(2, 1, 95), show, seasons), true)
  assert.equal(home.caughtUp(upTo(2, 1, 50), show, seasons), false)
  assert.equal(home.caughtUp(upTo(1, 2, 95), show, seasons), false)
  assert.equal(home.caughtUp({ x: entry(film(1), 50, 1) }, film(1), []), false)
})

test('главная: порядок избранного меняется раз в день', () => {
  const items = Array.from({ length: 20 }, (_, i) => film(i + 1))
  const ids = (day) => home.orderOfDay(items, day).map((i) => i.id)
  assert.deepEqual(ids(20815), ids(20815))
  assert.notDeepEqual(ids(20815), ids(20816))
  assert.deepEqual(
    ids(20816).toSorted((a, b) => a - b),
    items.map((i) => i.id)
  )
})

test('главная: похожее на недавнее, без низких оценок, повторов и частей одной истории', () => {
  const seen = (item, at) => ({ ...entry(item, 1, 0), watched: at ? [at] : [] })
  const history = {
    a: seen(film(1), 5),
    b: seen(film(2), 9),
    c: seen(film(3), 7),
    d: seen(film(4))
  }
  assert.deepEqual(
    home.lastWatched(history, { 'movie-3': 4 }).map((i) => i.id),
    [2, 1]
  )

  const many = (from, count) =>
    Array.from({ length: count }, (_, i) => ({ ...film(from + i), poster: 'p' }))
  const rows = home.similarRows(
    [
      { item: film(1), similar: [film(2), ...many(10, 8)] },
      { item: film(2), similar: many(30, 8) },
      { item: film(3), similar: many(40, 3) },
      { item: film(4), similar: many(15, 12) }
    ],
    new Set(['movie-10'])
  )
  assert.deepEqual(
    rows.map((r) => [r.item.id, r.similar[0].id, r.similar.length]),
    [
      [1, 11, 7],
      [4, 18, 9]
    ]
  )
})
