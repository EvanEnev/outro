/** The same TMDB address on a mirror; the mirror may be given with or without /3 and /t/p */
export function mirrorUrl(mirror: string, url: string): string {
  const { pathname, search } = new URL(url)
  return mirror.replace(/\/+$/, '').replace(/\/(3|t\/p)$/, '') + pathname + search
}
