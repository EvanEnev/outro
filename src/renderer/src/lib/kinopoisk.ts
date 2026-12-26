export interface Scores {
  kinopoisk?: number
  imdb?: number
}

export function parseScores(xml: string): Scores {
  const score = (name: string): number | undefined =>
    Number(new RegExp(`<${name}_rating[^>]*>([\\d.]+)<`).exec(xml)?.[1]) || undefined
  return { kinopoisk: score('kp'), imdb: score('imdb') }
}

/** Numbers of the titles a saved Kinopoisk page links to */
export const kinopoiskIds = (html: string): string[] => [
  ...new Set([...html.matchAll(/\/(?:film|series)\/(\d+)/g)].map(([, id]) => id))
]
