export interface Mention {
  name: string
  year?: string
  /** The movie an award was given for */
  work?: string
}

export interface Biography {
  about: string
  awards: Mention[]
  projects: Mention[]
  facts: string
}

const EMOJI = '\\p{Extended_Pictographic}\\uFE0F?'
const HEADING = new RegExp(`^${EMOJI}\\s*([^:\\n]+?)\\s*${EMOJI}\\s*:\\s*`, 'u')
const SECTIONS: Record<string, 'awards' | 'projects' | 'facts'> = {
  'главные награды': 'awards',
  'главные проекты': 'projects',
  'интересный факт': 'facts',
  'интересные факты': 'facts'
}

/** Commas inside brackets and quotes belong to a title */
const split = (list: string): string[] =>
  list.split(/[,;]\s*(?![^[]*\])(?![^(]*\))(?![^«]*»)/).filter((item) => item.trim())

function mention(item: string): Mention {
  const [, name, year, work] =
    /^(.+?)(?:\s*\(\s*(\d{4}(?:,\s*\d{4})*)\s*\))?(?:\s*\[(.+)\])?[\s.]*$/s.exec(item.trim()) ?? []
  return { name: (name ?? item).replace(/^«([^«»]+)»$/, '$1'), year, work }
}

/** Most Russian biographies in TMDB share one layout with emoji headings; other texts stay whole */
export function parseBiography(text: string): Biography {
  const result: Biography = { about: '', awards: [], projects: [], facts: '' }
  const about: string[] = []
  for (const paragraph of text.split(/\n+/)) {
    const heading = HEADING.exec(paragraph)
    const section = heading && SECTIONS[heading[1].toLowerCase()]
    const body = section ? paragraph.slice(heading[0].length).trim() : paragraph
    if (!section) about.push(paragraph.replace(new RegExp(`^${EMOJI}\\s*`, 'u'), ''))
    else if (section === 'facts') result.facts = [result.facts, body].filter(Boolean).join('\n')
    else result[section].push(...split(body).map(mention))
  }
  result.about = about.join('\n').trim()
  return result
}
