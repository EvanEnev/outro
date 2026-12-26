import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import TmdbImage from '@renderer/components/global/TmdbImage'
import Facts from '@renderer/components/details/Facts'
import type { CardItem } from '@renderer/components/home/Top'
import { cn } from '@renderer/lib/utils'
import type { ContentDetails } from '@renderer/pages/Details'
import type { Choice } from '@renderer/store/pick'

const LABELS = [
  { choice: 'yes', className: 'text-yellow-400 group-data-[choice=yes]/swipe:opacity-100' },
  { choice: 'no', className: 'group-data-[choice=no]/swipe:opacity-100' },
  { choice: 'seen', className: 'text-sky-300 group-data-[choice=seen]/swipe:opacity-100' }
] as const

const direction = (x: number, y: number): Choice | undefined =>
  y < -90 && -y > Math.abs(x) ? 'seen' : x > 110 ? 'yes' : x < -110 ? 'no' : undefined

export default function SwipeCard({
  item,
  data,
  ref,
  onChoose
}: {
  item: CardItem
  data?: ContentDetails
  ref?: React.Ref<HTMLElement>
  onChoose?: (choice: Choice) => void
}): React.JSX.Element {
  const { t } = useTranslation()
  const start = useRef<{ x: number; y: number } | null>(null)

  const move = (e: React.PointerEvent<HTMLElement>): void => {
    if (!start.current) return
    const card = e.currentTarget
    const x = e.clientX - start.current.x
    const y = Math.min(0, e.clientY - start.current.y)
    if (!card.hasPointerCapture(e.pointerId)) {
      if (Math.hypot(x, y) < 6) return
      card.setPointerCapture(e.pointerId)
    }
    card.style.transition = 'none'
    card.style.transform = `translate(${x}px, ${y}px) rotate(${x / 40}deg)`
    card.dataset.choice = direction(x, y) ?? ''
  }
  const release = (e: React.PointerEvent<HTMLElement>): void => {
    if (!start.current) return
    const card = e.currentTarget
    const choice =
      e.type === 'pointerup'
        ? direction(e.clientX - start.current.x, Math.min(0, e.clientY - start.current.y))
        : undefined
    start.current = null
    card.style.transition = ''
    if (choice) return onChoose?.(choice)
    card.style.transform = ''
    card.dataset.choice = ''
  }

  return (
    <article
      ref={ref}
      inert={!onChoose}
      onPointerDown={(e) => {
        if (onChoose && e.button === 0) start.current = { x: e.clientX, y: e.clientY }
      }}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      className={cn(
        'group/swipe bg-card absolute inset-0 flex gap-8 overflow-hidden rounded-2xl shadow-2xl transition-[transform,translate,scale,filter] duration-300 select-none motion-reduce:transition-none',
        onChoose
          ? 'cursor-grab touch-none active:cursor-grabbing'
          : 'translate-y-5 scale-95 brightness-60'
      )}
    >
      <TmdbImage
        src={item.poster!}
        alt=""
        draggable={false}
        className="bg-muted aspect-2/3 h-full shrink-0 object-cover"
      />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-3 py-5 pr-8 min-[1000px]:gap-4 min-[1000px]:py-7">
        <h2 className="font-heading line-clamp-2 shrink-0 text-2xl font-bold tracking-tight text-balance min-[1000px]:text-3xl">
          {data?.title ?? item.title}
        </h2>
        {data ? (
          <>
            <Facts type={item.type} data={data} genres={5} />
            <p className="text-foreground/85 min-h-0 flex-1 overflow-hidden mask-b-from-80% leading-relaxed">
              {data.description}
            </p>
            <Link
              to={`/${item.type}/${item.id}`}
              draggable={false}
              className="focus-visible:ring-foreground text-foreground/70 hover:text-foreground rounded underline underline-offset-4 outline-none focus-visible:ring-2"
            >
              {t('pick.details')}
            </Link>
          </>
        ) : null}
      </div>
      {LABELS.map(({ choice, className }) => (
        <span
          key={choice}
          aria-hidden
          className={cn(
            'bg-background/90 absolute top-6 right-6 rounded-lg border-2 border-current px-4 py-1.5 font-semibold opacity-0 transition-opacity',
            className
          )}
        >
          {t(`pick.${choice}`)}
        </span>
      ))}
    </article>
  )
}
