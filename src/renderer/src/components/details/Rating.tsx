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
import { cardKey } from '@renderer/lib/watch'
import { setRating, useLibrary } from '@renderer/store/library'
import { requestSync } from '@renderer/store/shikimoriSync'

export default function Rating({ item }: { item: CardItem }): React.JSX.Element {
  const { t } = useTranslation()
  const rating = useLibrary((s) => s.ratings[cardKey(item)]) ?? null
  const items = [
    ...Array.from({ length: 10 }, (_, i) => ({ value: 10 - i, label: String(10 - i) })),
    ...(rating ? [{ value: null, label: t('details.no-rating') }] : [])
  ]

  return (
    <Select
      items={items}
      value={rating}
      onValueChange={(value) => {
        setRating(item, value)
        if (item.anime) requestSync(item)
      }}
    >
      <SelectTrigger
        aria-label={t('details.rating')}
        title={t('details.rating')}
        className="bg-secondary h-12 px-4 text-base data-[size=default]:h-12"
      >
        {rating ? (
          <IconStarFilled className="size-5 text-yellow-400" />
        ) : (
          <IconStar className="size-5" />
        )}
        <SelectValue>{() => rating ?? t('details.rate')}</SelectValue>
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
