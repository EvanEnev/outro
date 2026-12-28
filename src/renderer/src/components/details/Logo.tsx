import FadeImage from '@renderer/components/global/FadeImage'
import type { ContentDetails } from '@renderer/pages/Details'

export default function Logo({
  data: { logo, title }
}: {
  data: Pick<ContentDetails, 'logo' | 'title'>
}): React.JSX.Element {
  return logo ? (
    <FadeImage
      src={logo}
      alt={title}
      className="max-h-44 w-auto max-w-md object-contain object-left"
    />
  ) : (
    <h1 className="font-heading max-w-3xl text-5xl font-bold tracking-tight text-balance">
      {title}
    </h1>
  )
}
