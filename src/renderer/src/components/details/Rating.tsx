import { IconStar, IconStarFilled } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import type { CardItem } from '@renderer/components/home/Top'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@renderer/components/ui/select'
import { cn } from '@renderer/lib/utils'
import { cardKey } from '@renderer/lib/watch'
import { seasonKey, setRating, useLibrary } from '@renderer/store/library'
import { requestMyShows } from '@renderer/store/myshowsSync'
import { requestSync } from '@renderer/store/shikimoriSync'

export default function Rating({
  item,
  season
}: {
  item: CardItem
  season?: number
}): React.JSX.Element {
  const { t } = useTranslation()
  const whole = season === undefined
  const key = whole ? cardKey(item) : seasonKey(item, season)
  const rating = useLibrary((s) => s.ratings[key]) ?? null
  const name = t(whole ? 'details.rating' : 'details.season-rating')
  const icon = whole ? 'size-5' : 'size-4'
  const items = [
    ...Array.from({ length: 10 }, (_, i) => ({ value: 10 - i, label: String(10 - i) })),
    ...(rating ? [{ value: null, label: t('details.no-rating') }] : [])
  ]

  return (
    <Select
      items={items}
      value={rating}
      onValueChange={(value) => {
        setRating(key, value)
        if (item.anime) requestSync(item)
        if (whole && item.type === 'tv') requestMyShows(item)
      }}
    >
      <SelectTrigger
        aria-label={name}
        title={name}
        className={cn(whole && 'bg-secondary h-12 px-4 text-base data-[size=default]:h-12')}
      >
        {rating ? (
          <IconStarFilled className={cn(icon, 'text-yellow-400')} />
        ) : (
          <IconStar className={icon} />
        )}
        <SelectValue>
          {() => rating ?? t(whole ? 'details.rate' : 'details.rate-season')}
        </SelectValue>
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="start">
        {items.map(({ value, label }) => (
          <SelectItem key={label} value={value}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
