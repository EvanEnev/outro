export const TMDB_IMAGES = 'https://image.tmdb.org/t/p'

type ImageSize =
  | 'w92'
  | 'w154'
  | 'w185'
  | 'w300'
  | 'w342'
  | 'w500'
  | 'w780'
  | 'h632'
  | 'w300_and_h300_face'
  | 'original'

export function imageUrl(path: string | null, size: ImageSize = 'w342'): string | null {
  return path ? `${TMDB_IMAGES}/${size}${path}` : null
}
