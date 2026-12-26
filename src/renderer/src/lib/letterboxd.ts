export interface LetterboxdFilm {
  name: string
  year: number
  watched?: number[]
  rating?: number
  at: number
}

export async function unzip(file: Blob): Promise<Record<string, string>> {
  const view = new DataView(await file.arrayBuffer())
  const u16 = (at: number): number => view.getUint16(at, true)
  const u32 = (at: number): number => view.getUint32(at, true)
  let end = view.byteLength - 22
  while (end >= 0 && u32(end) !== 0x06054b50) end--
  if (end < 0) throw new Error('Letterboxd: это не zip')

  const files: Record<string, string> = {}
  let at = u32(end + 16)
  for (let left = u16(end + 10); left > 0; left--) {
    const nameEnd = at + 46 + u16(at + 28)
    const name = new TextDecoder().decode(view.buffer.slice(at + 46, nameEnd))
    const table = /^(?:letterboxd-[^/]+\/)?(watched|diary|watchlist|profile|ratings)\.csv$/.exec(
      name
    )?.[1]
    if (table) {
      const local = u32(at + 42)
      const start = local + 30 + u16(local + 26) + u16(local + 28)
      const data = file.slice(start, start + u32(at + 20))
      const packed = u16(at + 10) === 8
      const text = packed ? data.stream().pipeThrough(new DecompressionStream('deflate-raw')) : data
      files[table] = await new Response(text).text()
    }
    at = nameEnd + u16(at + 30) + u16(at + 32)
  }
  return files
}

function parseCsv(text = ''): Record<string, string>[] {
  const rows: string[][] = [[]]
  for (const [, quoted, plain, end] of text.matchAll(
    /(?:"((?:[^"]|"")*)"|([^,\r\n]*))(,|\r?\n|$)/g
  )) {
    rows.at(-1)!.push(quoted?.replaceAll('""', '"') ?? plain)
    if (end !== ',') rows.push([])
  }
  const [head, ...body] = rows
  return body.map((row) => Object.fromEntries(head.map((title, i) => [title, row[i] ?? ''])))
}

const noon = (day = ''): number => Date.parse(`${day}T12:00`) || 0

export function letterboxdFilms(files: Record<string, string>): LetterboxdFilm[] {
  if (!files.watched && !files.diary) throw new Error('Letterboxd: в архиве нет фильмов')
  const rows = (table: string): Record<string, string>[] =>
    parseCsv(files[table]).filter((row) => row.Name)
  const key = (row: Record<string, string>): string => `${row.Name} ${row.Year}`

  // Half-stars out of 5 there, points out of 10 here
  const ratings = new Map(rows('ratings').map((row) => [key(row), Number(row.Rating) * 2]))
  const films = new Map<string, LetterboxdFilm & { watched: number[] }>()
  for (const row of [...rows('watched'), ...rows('diary')]) {
    const film = films.get(key(row)) ?? {
      name: row.Name,
      year: Number(row.Year),
      watched: [],
      at: noon(row.Date),
      ...(ratings.get(key(row)) && { rating: ratings.get(key(row)) })
    }
    const day = noon(row['Watched Date'])
    if (day) film.watched.push(day)
    if (day) film.at = Math.max(...film.watched)
    films.set(key(row), film)
  }
  const planned = rows('watchlist')
    .filter((row) => !films.has(key(row)))
    .map((row) => ({ name: row.Name, year: Number(row.Year), at: noon(row.Date) }))
    .sort((a, b) => b.at - a.at)
  return [...films.values(), ...planned]
}

export const letterboxdUser = (files: Record<string, string>): string | undefined =>
  parseCsv(files.profile)[0]?.Username

export function feedFilms(xml: string): (LetterboxdFilm & { added: number })[] {
  const feed = new DOMParser().parseFromString(xml, 'text/xml')
  return [...feed.getElementsByTagName('item')].flatMap((item) => {
    const text = (tag: string): string => item.getElementsByTagName(tag)[0]?.textContent ?? ''
    const name = text('letterboxd:filmTitle')
    if (!name) return []
    const day = noon(text('letterboxd:watchedDate'))
    const added = Date.parse(text('pubDate')) || 0
    const year = Number(text('letterboxd:filmYear'))
    const rating = Number(text('letterboxd:memberRating')) * 2 || undefined
    return { name, year, watched: day ? [day] : [], rating, at: day || added, added }
  })
}

export const sameTitle = (a: string, b: string): boolean => {
  const [x, y] = [a, b].map((title) =>
    title
      .normalize('NFKD')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]/gu, '')
  )
  return x === y
}
