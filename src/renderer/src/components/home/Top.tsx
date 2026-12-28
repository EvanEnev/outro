import { useEffect, useEffectEvent, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { IconChevronDown, IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import LoadError from '@renderer/components/global/LoadError'
import ItemCard from '@renderer/components/home/ItemCard'
import { Button } from '@renderer/components/ui/button'
import { ScrollArea, ScrollBar } from '@renderer/components/ui/scroll-area'
import { useWatchedKeys } from '@renderer/hooks/useWatchedKeys'
import { cardKey } from '@renderer/lib/watch'

export interface CardItem {
  id: number
  type: 'movie' | 'tv'
  title: string
  subtitle?: string
  poster: string | null
  anime?: boolean
}

interface TopProps {
  title?: string
  to?: string
  query: {
    data?: CardItem[]
    isLoadingError?: boolean
    refetch?: () => unknown
    hasNextPage?: boolean
    isFetchingNextPage?: boolean
    isFetchNextPageError?: boolean
    fetchNextPage?: (options?: { cancelRefetch: boolean }) => unknown
  }
  grid?: boolean
  marks?: boolean
  onRemove?: (item: CardItem) => void
  actions?: (item: CardItem) => React.ReactNode
}

export function More({
  query
}: {
  query: Omit<TopProps['query'], 'data'> & { data?: unknown[] }
}): React.JSX.Element {
  const { t } = useTranslation()
  const button = useRef<HTMLButtonElement>(null)
  const load = useEffectEvent(() => query.fetchNextPage?.({ cancelRefetch: false }))
  const waiting = query.isFetchingNextPage || query.isFetchNextPageError
  const count = query.data?.length

  useEffect(() => {
    if (waiting) return undefined
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && load(), {
      rootMargin: '100%'
    })
    observer.observe(button.current!)
    return () => observer.disconnect()
  }, [waiting, count])

  return (
    <Button
      ref={button}
      variant="secondary"
      size="lg"
      className="mx-auto px-6"
      disabled={query.isFetchingNextPage}
      onClick={() => query.fetchNextPage?.()}
    >
      <IconChevronDown />
      {t('catalog.more')}
    </Button>
  )
}

export default function Top({
  title,
  to,
  query,
  grid = false,
  marks = true,
  onRemove,
  actions
}: TopProps): React.JSX.Element {
  const { t } = useTranslation()
  const rail = useRef<HTMLElement>(null)

  const scroll = (direction: 1 | -1): void => {
    const viewport = rail.current?.querySelector('[data-slot=scroll-area-viewport]')
    viewport?.scrollBy({ left: direction * viewport.clientWidth * 0.8, behavior: 'smooth' })
  }

  const watched = useWatchedKeys((marks && !onRemove && query.data) || [])
  const items: (CardItem | undefined)[] = [
    ...(query.data ?? []),
    ...Array(!query.data || query.isFetchingNextPage ? 12 : 0).fill(undefined)
  ]
  const cards = items.map((item, i) => (
    <ItemCard
      data={item}
      list={query.data}
      key={item ? cardKey(item) : i}
      watched={marks && !onRemove && item && watched.has(cardKey(item))}
      onRemove={onRemove}
    >
      {item && actions?.(item)}
    </ItemCard>
  ))

  if (grid) {
    return (
      <section className="flex flex-col gap-6">
        {title ? <h1 className="page-title px-12">{title}</h1> : null}
        {query.isLoadingError ? (
          <LoadError onRetry={() => query.refetch?.()} />
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(--spacing(40),1fr))] gap-x-5 gap-y-8 px-12">
            {cards}
          </div>
        )}
        {query.hasNextPage ? <More query={query} /> : null}
      </section>
    )
  }

  const onScroll = (e: React.UIEvent<HTMLElement>): void => {
    const { scrollWidth, scrollLeft, clientWidth } = e.target as HTMLElement
    const near = scrollWidth - scrollLeft < 2 * clientWidth
    if (!near || !query.hasNextPage || query.isFetchingNextPage || query.isFetchNextPageError)
      return
    query.fetchNextPage?.({ cancelRefetch: false })
  }

  return (
    <section className="flex flex-col gap-2" ref={rail} onScrollCapture={onScroll}>
      <div className="flex items-center justify-between px-12">
        <h2 className="section-title">
          {to ? (
            <Link
              to={to}
              className="focus-visible:ring-ring flex items-center gap-1 rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3"
            >
              {title}
              <IconChevronRight className="size-5" />
            </Link>
          ) : (
            title
          )}
        </h2>
        <div className="flex gap-1">
          <Button
            size="icon"
            variant="ghost"
            tabIndex={-1}
            aria-label={t('rail.back')}
            onClick={() => scroll(-1)}
          >
            <IconChevronLeft className="size-5" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            tabIndex={-1}
            aria-label={t('rail.forward')}
            onClick={() => scroll(1)}
          >
            <IconChevronRight className="size-5" />
          </Button>
        </div>
      </div>
      {query.isLoadingError ? (
        <LoadError onRetry={() => query.refetch?.()} />
      ) : (
        <ScrollArea className="w-full">
          <div className="flex w-max gap-5 px-12 pt-1 pb-4 *:w-44">{cards}</div>
          <ScrollBar
            orientation="horizontal"
            className="mx-12 opacity-0 transition-opacity data-hovering:opacity-100 data-scrolling:opacity-100"
          />
        </ScrollArea>
      )}
    </section>
  )
}
