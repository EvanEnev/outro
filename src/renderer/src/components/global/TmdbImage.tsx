import { TMDB_IMAGES } from '@renderer/api/images'
import { useSettings } from '@renderer/store/settings'
import { mirrorUrl } from '../../../../shared/tmdb'

/** Saved posters keep the TMDB address, so the mirror is applied here and not in the data */
export default function TmdbImage({
  src,
  ...props
}: React.ComponentProps<'img'>): React.JSX.Element {
  const mirror = useSettings((s) => s.tmdbImagesMirror && s.tmdbImagesUrl)
  return (
    <img
      alt=""
      {...props}
      src={mirror && src?.startsWith(TMDB_IMAGES) ? mirrorUrl(mirror, src) : src}
    />
  )
}
