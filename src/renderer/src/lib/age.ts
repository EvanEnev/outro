/** The rating of the viewer's country; many titles have none there, but almost all have an American one */
export function ageRating(
  ratings: { country: string; rating: string }[],
  contentLanguage: string
): string | null {
  for (const country of [contentLanguage.split('-')[1], 'US']) {
    const found = ratings.find((r) => r.country === country && r.rating && r.rating !== 'NR')
    if (found) return /^\d+$/.test(found.rating) ? `${found.rating}+` : found.rating
  }
  return null
}
