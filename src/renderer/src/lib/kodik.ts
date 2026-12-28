export interface Dub {
  name: string
  team: string
  subtitles: boolean
  page: string
  views: number
}

export interface Video {
  number: string
  iframe_url: string
  views: number
  data: { dubbing: string }
}

export const teamOf = (name: string): string => name.replace(/^(Озвучка|Субтитры)\s+/, '')

export function dubsOf(videos: Video[], episode: number, site: string): Dub[] {
  const dubs = new Map<string, Dub>()
  for (const { number, iframe_url: url, views, data } of videos) {
    const page = new URL(url, site).href
    const name = data.dubbing
    if (Number(number) !== episode || !page.startsWith(`${site}/`) || dubs.has(name)) continue
    dubs.set(name, {
      name,
      team: teamOf(name),
      subtitles: name.startsWith('Субтитры'),
      page,
      views
    })
  }
  return [...dubs.values()].sort(
    (a, b) => Number(a.subtitles) - Number(b.subtitles) || b.views - a.views
  )
}

const find = (text: string, pattern: RegExp, what: string): string => {
  const found = pattern.exec(text)?.[1]
  if (!found) throw new Error(`Kodik: на странице нет ${what}`)
  return found
}

export function parsePlayer(html: string): { script: string; form: Record<string, string> } {
  const field = (name: string): string =>
    find(html, new RegExp(`vInfo\\.${name}\\s*=\\s*'([^']+)'`), name)
  return {
    script: find(html, /src="(\/assets\/js\/app\.player_single[^"]+)/, 'скрипта плеера'),
    form: {
      ...JSON.parse(find(html, /var\s+urlParams\s*=\s*'([^']+)'/, 'подписи')),
      type: field('type'),
      hash: field('hash'),
      id: field('id')
    }
  }
}

export const linksPath = (script: string): string =>
  atob(find(script, /\$\.ajax\([^>]+,url:\s*atob\(["']([\w=]+)["']\)/, 'адреса ссылок'))

const shifted = (text: string, by: number): string =>
  text.replace(/[a-z]/gi, (letter) => {
    const first = letter <= 'Z' ? 65 : 97
    return String.fromCharCode(((letter.charCodeAt(0) - first + by) % 26) + first)
  })

/** Kodik hides links behind base64 with rotated letters and changes the rotation now and then */
function decodeLink(text: string): string | undefined {
  for (let by = 0; by < 26; by++) {
    try {
      const link = atob(shifted(text, by))
      if (/^(https?:)?\/\/[\w.-]+\/[\x20-\x7e]+$/.test(link)) {
        return link.replace(/^(https?:)?/, 'https:')
      }
    } catch {
      continue
    }
  }
  return undefined
}

type Links = Record<string, { src: string }[]>

export function bestStream(links: Links, limit = Infinity): string {
  const qualities = Object.keys(links).filter((quality) => Number(quality) <= limit)
  for (const quality of qualities.sort((a, b) => Number(b) - Number(a))) {
    const link = links[quality][0] && decodeLink(links[quality][0].src)
    if (link) return link
  }
  throw new Error('Kodik: ссылки на видео не расшифровались')
}
