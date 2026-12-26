import TmdbImage from '@renderer/components/global/TmdbImage'
import { cn } from '@renderer/lib/utils'

const show = (img: HTMLImageElement): void => void (img.dataset.loaded = '')

export default function FadeImage({
  className,
  ...props
}: React.ComponentProps<'img'>): React.JSX.Element {
  return (
    <TmdbImage
      {...props}
      ref={(img) => {
        if (img?.complete) show(img)
      }}
      onLoad={(e) => show(e.currentTarget)}
      onError={(e) => show(e.currentTarget)}
      className={cn('opacity-0 transition-opacity duration-300 data-loaded:opacity-100', className)}
    />
  )
}
