import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { saveRate } from '@renderer/api/shikimori'
import type { CardItem } from '@renderer/components/home/Top'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@renderer/components/ui/select'
import { useAnime, useMe, useRate } from '@renderer/hooks/useShikimori'
import type { ContentDetails } from '@renderer/pages/Details'
import { STATUSES, type Anime, type AnimePart, type Status } from '@renderer/lib/shikimori'
import { requestSync } from '@renderer/store/shikimoriSync'

function StatusSelect({
  item,
  userId,
  anime,
  part,
  className
}: {
  item: CardItem
  userId: number
  anime: Anime
  part?: number
  className?: string
}): React.JSX.Element {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { data: rate, isSuccess } = useRate(userId, anime.id)
  const { mutate, isPending, isError } = useMutation({
    mutationFn: (status: Status) =>
      saveRate(userId, anime.id, rate ?? null, {
        status,
        ...(status === 'completed' && anime.episodes ? { episodes: anime.episodes } : {})
      }),
    onSuccess: (saved) => requestSync(item, saved),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['shikimori', 'rate', anime.id] })
  })
  const items = STATUSES.map((s) => ({ value: s, label: t(`shikimori.${s}`) }))
  const name = part ? t('shikimori.part', { part }) : 'Shikimori'
  const state = isError ? 'failed' : (rate?.status ?? 'none')

  return (
    <Select
      items={items}
      value={rate?.status ?? null}
      disabled={!isSuccess || isPending}
      onValueChange={(status) => status && mutate(status)}
    >
      <SelectTrigger aria-label={name} title={anime.name} className={className}>
        <SelectValue>{() => `${name}: ${t(`shikimori.${state}`)}`}</SelectValue>
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="start">
        {items.map(({ value, label }) => (
          <SelectItem key={value} value={value}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export default function ShikimoriStatus({
  item,
  data,
  pick,
  className
}: {
  item: CardItem
  data: ContentDetails
  pick: (anime: Anime[]) => AnimePart[]
  className?: string
}): React.JSX.Element[] | null {
  const { data: me } = useMe()
  const { data: anime } = useAnime(data, !!me)
  if (!me || !anime) return null

  const parts = pick(anime)
  return parts.map((p, i) => (
    <StatusSelect
      key={p.anime.id}
      item={item}
      userId={me.id}
      anime={p.anime}
      part={parts.length > 1 ? i + 1 : undefined}
      className={className}
    />
  ))
}
