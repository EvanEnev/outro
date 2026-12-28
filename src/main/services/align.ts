export const RATE = 8000

const FINE = 100
const STEP = 4
const COARSE = FINE / STEP

export const PROBES = 8
const WINDOW = 30
const MAX_SHIFT = 100
/** Shifts closer than this are the same cut that drifts, not a new one */
const DRIFT = 0.3
/** Smaller differences are measuring noise */
const NOISE = 0.05
const SEAM = 8
const SWITCH = 0.25
const ENOUGH = 0.3

export interface Sound {
  fine: Float32Array
  coarse: Float32Array
}

export interface Piece {
  from: number
  to: number
  dubFrom: number
  dubTo: number
}

/** Loudness 100 times a second without its slow changes: voices differ, music and noises match */
export function soundOf(samples: Int16Array): Sound {
  const size = RATE / FINE
  const count = Math.floor(samples.length / size)
  const sums = new Float64Array(count + 1)
  const loudness = new Float32Array(count)
  let previous = 0
  for (let i = 0; i < count; i++) {
    let energy = 0
    for (let j = i * size; j < (i + 1) * size; j++) {
      energy += (samples[j] - previous * 0.9) ** 2
      previous = samples[j]
    }
    loudness[i] = Math.log(1 + Math.sqrt(energy / size))
    sums[i + 1] = sums[i] + loudness[i]
  }
  const fine = loudness.map((value, i) => {
    const from = Math.max(0, i - FINE)
    const to = Math.min(count, i + FINE + 1)
    return value - (sums[to] - sums[from]) / (to - from)
  })
  const coarse = new Float32Array(Math.floor(count / STEP))
  for (let i = 0; i < coarse.length * STEP; i++) coarse[Math.floor(i / STEP)] += fine[i] / STEP
  return { fine, coarse }
}

function closest(
  part: Float32Array,
  whole: Float32Array,
  from: number,
  to: number
): { at: number; score: number } {
  const { length } = part
  const mean = part.reduce((sum, x) => sum + x, 0) / length
  const centered = part.map((x) => x - mean)
  const spread = centered.reduce((sum, x) => sum + x * x, 0)
  let found = { at: from, score: 0 }
  for (let at = from; at <= to; at++) {
    let sum = 0
    let squares = 0
    let product = 0
    for (let i = 0; i < length; i++) {
      const x = whole[at + i] ?? 0
      sum += x
      squares += x * x
      product += centered[i] * x
    }
    const score = product / Math.sqrt(spread * (squares - (sum * sum) / length))
    if (score > found.score) found = { at, score }
  }
  return found
}

interface Match {
  shift: number
  score: number
}

function near(part: Sound, dub: Sound, at: number, shift: number, range: number): Match {
  const middle = Math.round((at + shift) * FINE)
  const reach = Math.round(range * FINE)
  const found = closest(part.fine, dub.fine, middle - reach, middle + reach)
  return { shift: found.at / FINE - at, score: found.score }
}

function anywhere(part: Sound, dub: Sound, at: number): Match {
  const from = Math.round((at - MAX_SHIFT) * COARSE)
  const rough = closest(part.coarse, dub.coarse, from, from + 2 * MAX_SHIFT * COARSE)
  return near(part, dub, at, rough.at / COARSE - at, 0.1)
}

/** One wrong guess must not win, so a change of shift has to pay for itself with better matches */
function steadiest(rows: Match[][]): Match[] {
  let paths = rows[0].map((match) => ({ total: match.score, path: [match] }))
  for (const row of rows.slice(1)) {
    paths = row.map((match) => {
      const cost = (last: Match): number => Math.min(SWITCH, Math.abs(match.shift - last.shift) / 2)
      const [best] = paths
        .map(({ total, path }) => ({ total: total - cost(path.at(-1)!), path }))
        .sort((a, b) => b.total - a.total)
      return { total: best.total + match.score, path: [...best.path, match] }
    })
  }
  return paths.sort((a, b) => b.total - a.total)[0].path
}

/** How to cut the dub so that it follows the video; null when they do not match */
export async function align(
  duration: number,
  dub: Sound,
  listen: (from: number, length: number) => Promise<Sound>
): Promise<Piece[] | null> {
  const window = Math.min(WINDOW, duration / PROBES)
  const starts = Array.from(
    { length: PROBES },
    (_, i) => (i * (duration - window)) / (PROBES - 1)
  ).map((at) => Math.floor(at * FINE) / FINE)
  const parts: Sound[] = []
  for (const at of starts) parts.push(await listen(at, window))
  const guesses = parts.map((part, i) => anywhere(part, dub, starts[i]).shift)
  const path = steadiest(
    parts.map((part, i) => guesses.map((shift) => near(part, dub, starts[i], shift, 0.1)))
  )
  if (path.reduce((sum, m) => sum + m.score, 0) / PROBES < ENOUGH) return null

  const middles = starts.map((at) => at + window / 2)
  const pieces: Piece[] = []
  let from = Math.max(0, -path[0].shift)
  let shift = path[0].shift
  const cut = (to: number, next: number): void => {
    if (to > from) pieces.push({ from, to, dubFrom: from + shift, dubTo: to + next })
    from = Math.max(from, to)
    shift = next
  }
  for (let i = 1; i < PROBES; i++) {
    const next = path[i].shift
    const change = next - shift
    if (Math.abs(change) < NOISE) continue
    if (Math.abs(change) < DRIFT) {
      cut(middles[i - 1], shift)
      cut(middles[i], next)
      continue
    }
    // The dub has nothing for what the video adds here
    const added = Math.max(0, -change)
    let left = middles[i - 1]
    let right = Math.max(left, middles[i] - added)
    while (right - left > 0.5) {
      const seam = Math.floor(((left + right) / 2) * FINE) / FINE
      const later = Math.max(0, seam + added - SEAM)
      const before = near(await listen(seam, SEAM), dub, seam, shift, 0.1)
      const after = near(await listen(later, SEAM), dub, later, next, 0.1)
      if (before.score >= after.score) left = seam
      else right = seam
    }
    cut((left + right) / 2, shift)
    from += added
    shift = next
  }
  cut(duration, shift)
  return pieces
}
