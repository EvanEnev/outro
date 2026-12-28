import { useQuery } from '@tanstack/react-query'
import { IconDownload } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { searchNyaa, searchReleases } from '@renderer/api/parser'
import SourceRow from '@renderer/components/details/SourceRow'
import { CardItem } from '@renderer/components/home/Top'
import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@renderer/components/ui/select'
import { Skeleton } from '@renderer/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@renderer/components/ui/toggle-group'
import { useSize } from '@renderer/hooks/useSize'
import { useTags, useVoiceLabel } from '@renderer/hooks/useTags'
import {
  filterReleases,
  filterValues,
  qualityName,
  sortReleases,
  withPrefer,
  type Filter,
  type Wanted
} from '@renderer/lib/releases'
import { setPrefer, useLibrary } from '@renderer/store/library'
import { useSettings } from '@renderer/store/settings'

export function FilterSelect<T extends string | number>({
  all,
  value,
  values,
  label,
  onChange
}: {
  all: string
  value: T | null
  values: readonly T[]
  label: (value: T) => string
  onChange: (value: T | null) => void
}): React.JSX.Element | null {
  if (!values.length && value === null) return null
  const options = value === null || values.includes(value) ? values : [value, ...values]
  const items = [
    { value: null, label: all },
    ...options.map((v) => ({ value: v, label: label(v) }))
  ]

  return (
    <Select items={items} value={value} onValueChange={(next) => onChange(next as T | null)}>
      <SelectTrigger size="sm" aria-label={all}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="start">
        {items.map((item) => (
          <SelectItem key={String(item.value)} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export default function Releases({
  source,
  type,
  queries,
  query,
  season,
  episode,
  filter: chosen,
  disabled,
  onQuery,
  onFilter,
  onPick,
  onSave
}: {
  source: 'parser' | 'nyaa'
  type: CardItem['type']
  queries: string[] | undefined
  query: string
  season: number | undefined
  episode: Wanted | undefined
  filter: Filter
  disabled: boolean
  onQuery: (query: string) => void
  onFilter: (filter: Filter) => void
  onPick: (link: string) => void
  onSave?: (link: string) => void
}): React.JSX.Element {
  const { t } = useTranslation()
  const size = useSize()
  const tags = useTags()
  const voiceLabel = useVoiceLabel()
  const prefer = useLibrary((s) => s.prefer)
  const { parserType, parserUrl, parserKey } = useSettings()
  const nyaa = source === 'nyaa'
  const { data, error } = useQuery({
    queryKey: nyaa ? ['nyaa', query] : ['parser', parserType, parserUrl, parserKey, type, query],
    queryFn: () => (nyaa ? searchNyaa(query) : searchReleases(query, type)),
    enabled: (nyaa || parserUrl !== '') && query !== '',
    retry: false,
    staleTime: 10 * 60 * 1000
  })

  if (!nyaa && !parserUrl) return <p className="text-muted-foreground">{t('parser.off')}</p>

  const wanted = data && season && filterReleases(data, { season }).length ? season : null
  const filter = withPrefer(
    data ?? [],
    {
      ...chosen,
      season: chosen.season === undefined ? wanted : chosen.season,
      voice: nyaa ? null : chosen.voice
    },
    prefer,
    episode
  )
  const shown = data && sortReleases(filterReleases(data, filter, episode), prefer, episode)

  return (
    <>
      <div className="flex flex-col gap-2">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            onQuery(String(new FormData(e.currentTarget).get('query')).trim())
          }}
        >
          <Input
            key={query}
            name="query"
            required
            defaultValue={query}
            aria-label={t('parser.query')}
          />
          <Button type="submit" variant="secondary">
            {t('parser.search')}
          </Button>
        </form>
        {queries && queries.length > 1 ? (
          <ToggleGroup
            aria-label={t('parser.titles')}
            className="flex-wrap"
            size="sm"
            value={[query]}
            onValueChange={([next]) => next && onQuery(next)}
          >
            {queries.map((q) => (
              <ToggleGroupItem key={q} value={q} className="text-xs">
                {q}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-destructive">
          {nyaa
            ? t('parser.nyaa-failed')
            : t(error.message === 'denied' ? 'parser.denied' : 'parser.failed', { url: parserUrl })}
        </p>
      ) : !data || !shown ? (
        <div role="status" aria-label={t('parser.searching')} className="flex flex-col gap-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-16 rounded-lg" />
          ))}
        </div>
      ) : !data.length ? (
        <p className="text-muted-foreground">{t('parser.empty')}</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {type === 'tv' ? (
              <FilterSelect
                all={t('release.any-season')}
                value={filter.season ?? null}
                values={filterValues(data, filter, 'season')}
                label={(number) => t('details.season-number', { number })}
                onChange={(value) => onFilter({ ...chosen, season: value })}
              />
            ) : null}
            <FilterSelect
              all={t('release.any-quality')}
              value={filter.quality ?? null}
              values={filterValues(data, filter, 'quality')}
              label={(quality) => qualityName(quality)!}
              onChange={(quality) => {
                onFilter({ ...chosen, quality })
                setPrefer({ quality })
              }}
            />
            <FilterSelect
              all={t('release.any-voice')}
              value={filter.voice ?? null}
              values={filterValues(data, filter, 'voice')}
              label={voiceLabel}
              onChange={(voice) => {
                onFilter({ ...chosen, voice })
                setPrefer({ voice })
              }}
            />
            <FilterSelect
              all={t('release.by-seeders')}
              value={prefer.sort ?? null}
              values={['size'] as const}
              label={() => t('release.by-size')}
              onChange={(sort) => setPrefer({ sort })}
            />
            <span role="status" className="text-muted-foreground ml-auto text-sm tabular-nums">
              {t('release.found', { count: shown.length })}
            </span>
          </div>
          {shown.length ? (
            <ul className="-mx-3">
              {shown.map((release, i) => (
                <li key={i} className="flex items-start gap-1 *:first:min-w-0">
                  <SourceRow
                    lead={qualityName(release.quality)}
                    note={release.source}
                    tags={tags(release, filter.voice ?? prefer.voice, episode)}
                    title={release.title}
                    disabled={disabled}
                    onClick={() => onPick(release.link)}
                  >
                    <span className="text-foreground text-sm">{size(release.size)}</span>
                    <span className={release.seeders ? undefined : 'text-destructive'}>
                      {t('parser.seeders', { count: release.seeders })}
                    </span>
                    <span title={release.tracker}>{release.tracker}</span>
                  </SourceRow>
                  {onSave ? (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="mt-2.5"
                      disabled={disabled}
                      aria-label={t('save.one')}
                      title={t('save.one')}
                      onClick={() => onSave(release.link)}
                    >
                      <IconDownload />
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex flex-col items-start gap-3">
              <p className="text-muted-foreground">{t('release.none')}</p>
              <Button
                variant="secondary"
                onClick={() => onFilter({ season: null, quality: null, voice: null })}
              >
                {t('release.reset')}
              </Button>
            </div>
          )}
        </>
      )}
    </>
  )
}
