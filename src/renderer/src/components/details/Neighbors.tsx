import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'
import TmdbImage from '@renderer/components/global/TmdbImage'
import type { CardItem } from '@renderer/components/home/Top'
import { Button } from '@renderer/components/ui/button'
import { useDetails } from '@renderer/hooks/useDetails'
import { isAndroid } from '@renderer/lib/platform'
import { cn } from '@renderer/lib/utils'

function Neighbor({
  item,
  list,
  next = false
}: {
  item: CardItem
  list: CardItem[]
  next?: boolean
}): React.JSX.Element {
  const { t } = useTranslation()
  const { data } = useDetails(item.type, item.id)
  const name = t(next ? 'details.next' : 'details.previous', { title: item.title })
  const Icon = next ? IconChevronRight : IconChevronLeft
  const key = next ? 'ArrowRight' : 'ArrowLeft'
  // With a remote the focus stays here, so that OK flips again
  const { state } = useLocation()
  const again = isAndroid && state.flipped === key
  const keepFocus = useCallback(
    (button: HTMLElement | null) => {
      if (again) button?.focus({ preventScroll: true })
    },
    [again]
  )

  return (
    <>
      <Button
        ref={keepFocus}
        tabIndex={isAndroid ? -1 : undefined}
        variant="ghost"
        className={cn(
          'absolute top-[calc(50vh-1.25rem)] z-10 size-10 rounded-full',
          next ? 'right-1' : 'left-1'
        )}
        nativeButton={false}
        render={
          <Link
            to={`/${item.type}/${item.id}`}
            replace
            state={{ list, flipped: key }}
            data-flip={key}
          />
        }
        aria-label={name}
        title={name}
      >
        <Icon className="size-6 drop-shadow-[0_0_3px_rgb(0_0_0/0.8)]" />
      </Button>
      {/* Loaded ahead, or the next title would open on a black screen */}
      {data?.background ? <TmdbImage src={data.background} alt="" className="hidden" /> : null}
    </>
  )
}

/** Flips through the list the title was opened from, so going back still leads to that list */
export default function Neighbors({
  type,
  id
}: Pick<CardItem, 'type' | 'id'>): React.JSX.Element | null {
  const list: CardItem[] = useLocation().state?.list ?? []
  const index = list.findIndex((item) => item.type === type && item.id === id)
  if (index < 0) return null
  const previous = list[index - 1]
  const next = list[index + 1]

  return (
    <>
      {previous ? <Neighbor item={previous} list={list} /> : null}
      {next ? <Neighbor item={next} list={list} next /> : null}
    </>
  )
}
