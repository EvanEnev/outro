import { IconCheck, IconMovie, IconX } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import FadeImage from '@renderer/components/global/FadeImage'
import { CardItem } from '@renderer/components/home/Top'
import { Button } from '@renderer/components/ui/button'
import { Link } from 'react-router-dom'
import { Skeleton } from '@renderer/components/ui/skeleton'
import WatchProgress from '@renderer/components/home/WatchProgress'
import { lastEntry } from '@renderer/lib/watch'
import { useLibrary } from '@renderer/store/library'

export default function ItemCard({
  data,
  list,
  watched = false,
  onRemove,
  children
}: {
  data?: CardItem
  list?: CardItem[]
  watched?: boolean
  onRemove?: (item: CardItem) => void
  /** Buttons over the card */
  children?: React.ReactNode
}): React.JSX.Element {
  const { t } = useTranslation()
  const last = useLibrary((s) => data && lastEntry(s.history, data))

  if (!data) {
    return (
      <div>
        <Skeleton className="aspect-2/3 w-full rounded-lg" />
        <Skeleton className="mt-3 h-4 w-3/4" />
      </div>
    )
  }

  return (
    <div className="relative">
      <Link
        to={`/${data.type}/${data.id}`}
        state={{ list }}
        className="group/card flex flex-col gap-0.5 text-sm whitespace-normal outline-none"
      >
        <div className="group-hover/card:ring-foreground group-focus-visible/card:ring-foreground bg-muted relative mb-2 aspect-2/3 overflow-hidden rounded-lg ring-2 ring-transparent transition-shadow">
          {data.poster ? (
            <FadeImage src={data.poster} className="size-full object-cover" />
          ) : (
            <IconMovie className="text-muted-foreground absolute inset-0 m-auto size-10" />
          )}
          <WatchProgress entry={last} />
          {watched ? (
            <span
              role="img"
              aria-label={t('details.watched')}
              title={t('details.watched')}
              className="absolute top-2 right-2 grid size-7 place-items-center rounded-full bg-black/70 text-yellow-400"
            >
              <IconCheck className="size-4" />
            </span>
          ) : null}
        </div>
        <span className="line-clamp-2 font-medium">{data.title}</span>
        {data.subtitle ? (
          <span className="text-muted-foreground line-clamp-2">{data.subtitle}</span>
        ) : null}
      </Link>
      {onRemove ? (
        <Button
          size="icon-sm"
          variant="secondary"
          className="absolute top-2 right-2 rounded-full"
          aria-label={t('home.remove', { title: data.title })}
          onClick={() => onRemove(data)}
        >
          <IconX />
        </Button>
      ) : null}
      {children}
    </div>
  )
}
