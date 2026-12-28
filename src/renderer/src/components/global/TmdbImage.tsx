import { useState } from 'react'
import { useSettings } from '@renderer/store/settings'
import { KEPT_IMAGES, mirrorUrl, TMDB_IMAGES } from '../../../../shared/tmdb'

/**
 * Saved posters keep the TMDB address, so the mirror is applied here and not in the data.
 * What does not load may be among the images kept for downloaded titles.
 */
export default function TmdbImage({
  src,
  onError,
  ...props
}: React.ComponentProps<'img'>): React.JSX.Element {
  const mirror = useSettings((s) => s.tmdbImagesMirror && s.tmdbImagesUrl)
  const [failed, setFailed] = useState<string>()
  const tmdb = src?.startsWith(TMDB_IMAGES) ? src : undefined
  const kept = tmdb && failed === tmdb ? KEPT_IMAGES + tmdb.slice(TMDB_IMAGES.length) : undefined
  return (
    <img
      alt=""
      {...props}
      src={kept ?? (mirror && tmdb ? mirrorUrl(mirror, tmdb) : src)}
      onError={(e) => {
        if (tmdb && !kept) setFailed(tmdb)
        else onError?.(e)
      }}
    />
  )
}
