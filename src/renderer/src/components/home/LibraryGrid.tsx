import { useState } from 'react'
import { IconDeviceTv, IconLayoutGrid, IconMovie } from '@tabler/icons-react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Search from '@renderer/components/global/Search'
import Top, { CardItem } from '@renderer/components/home/Top'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@renderer/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@renderer/components/ui/toggle-group'

const PAGE = 60
const reached = new Map<string, number>()

const KINDS = [
  { value: 'all', label: 'catalog.all', Icon: IconLayoutGrid },
  { value: 'movie', label: 'nav.movies', Icon: IconMovie },
  { value: 'tv', label: 'nav.tv', Icon: IconDeviceTv }
] as const

export default function LibraryGrid({
  title,
  items,
  year: yearOf,
  marks,
  empty,
  actions,
  children
}: {
  title: string
  items: CardItem[]
  year: (item: CardItem) => string | undefined
  marks: boolean
  empty: string
  actions?: (item: CardItem) => React.ReactNode
  /** The choice of the list */
  children: React.ReactNode
}): React.JSX.Element {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const filters = params.toString()
  const place = `${title} ${filters}`
  const [, setShown] = useState(0)
  const shown = reached.get(place) ?? PAGE

  const q = params.get('q') ?? ''
  const type = params.get('type') ?? 'all'
  const year = params.get('year') ?? ''
  const setFilter = (name: string, value: string): void => {
    const next = new URLSearchParams(params)
    if (value) next.set(name, value)
    else next.delete(name)
    setParams(next, { replace: true })
  }

  const found = items.filter(
    (item) =>
      item.title.toLowerCase().includes(q.toLowerCase()) &&
      (type === 'all' || item.type === type) &&
      (!year || yearOf(item) === year)
  )
  const years = [...new Set(items.map(yearOf))].filter((y) => y !== undefined && /^\d{4}$/.test(y))
  const yearItems = [
    { value: '', label: t('library.any-year') },
    ...years
      .sort()
      .reverse()
      .map((y) => ({ value: y!, label: y! }))
  ]

  const header = (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-12">
      <h1 className="page-title">{title}</h1>
      {children}
    </div>
  )
  if (!items.length) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <p className="px-12">{empty}</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {header}
      <div className="flex flex-wrap items-center gap-3 px-12">
        <ToggleGroup
          aria-label={t('person.kind')}
          className="mr-auto"
          value={[type]}
          onValueChange={([next]) => next && setFilter('type', next === 'all' ? '' : next)}
        >
          {KINDS.map(({ value, label, Icon }) => (
            <ToggleGroupItem key={value} value={value}>
              <Icon />
              {t(label)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Select
          items={yearItems}
          value={year}
          onValueChange={(value) => setFilter('year', value ?? '')}
        >
          <SelectTrigger aria-label={t('catalog.year')} className="min-w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            {yearItems.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Search value={q} label={t('library.search')} onSearch={(value) => setFilter('q', value)} />
      </div>
      {found.length ? (
        <Top
          grid
          marks={marks}
          actions={actions}
          query={{
            data: found.slice(0, shown),
            hasNextPage: found.length > shown,
            fetchNextPage: () => {
              reached.set(place, shown + PAGE)
              setShown(shown + PAGE)
            }
          }}
        />
      ) : (
        <p className="px-12">{t('catalog.empty')}</p>
      )}
    </div>
  )
}
