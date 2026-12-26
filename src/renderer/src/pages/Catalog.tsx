import { IconDeviceTv, IconEyeOff, IconLayoutGrid, IconMovie } from '@tabler/icons-react'
import { useEffect, useRef } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ANIME_TOPS } from '@renderer/api/animeTop'
import { ANIMATION } from '@renderer/api/cards'
import { isTop, SORTS, type Sort } from '@renderer/api/catalog'
import Top, { CardItem } from '@renderer/components/home/Top'
import { Input } from '@renderer/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@renderer/components/ui/select'
import { Toggle } from '@renderer/components/ui/toggle'
import { ToggleGroup, ToggleGroupItem } from '@renderer/components/ui/toggle-group'
import { useCatalog, useGenres, useStudio } from '@renderer/hooks/useCatalog'
import { useWatchedKeys } from '@renderer/hooks/useWatchedKeys'
import { SERVICES, THEMES, type Service, type Theme } from '@renderer/lib/collections'
import { SEASONS } from '@renderer/lib/shikimori'
import { cn } from '@renderer/lib/utils'
import { cardKey } from '@renderer/lib/watch'

export default function Catalog({
  type: section,
  anime = false
}: {
  type: CardItem['type']
  anime?: boolean
}): React.JSX.Element {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const {
    id: studio,
    theme,
    service
  } = useParams() as { id?: string; theme?: Theme; service?: Service }
  const { data: studioName } = useStudio(studio)
  const keyword = theme && THEMES[theme].keyword
  const network = service && SERVICES[service].network
  const mixed = anime || studio !== undefined || theme !== undefined
  const chosen = (['movie', 'tv'] as const).find((k) => k === params.get('type'))
  const genre = params.get('genre') ?? undefined
  const year = params.get('year') ?? undefined
  const sorts: Sort[] = anime ? [...ANIME_TOPS, ...SORTS] : [...SORTS]
  const sort = sorts.find((s) => s === params.get('sort')) ?? (studio ? 'new' : sorts[0])
  const top = isTop(sort)
  const type = (mixed && chosen) || (top ? undefined : section)
  const season = top ? SEASONS.find((s) => s === params.get('season')) : undefined
  const query = useCatalog(type, { genre, year, season, sort, anime, studio, keyword, network })
  const fresh = params.has('fresh')
  const watched = useWatchedKeys((fresh && query.data) || [])
  const items = fresh ? query.data?.filter((item) => !watched.has(cardKey(item))) : query.data
  const { data: genres = [] } = useGenres(top ? 'anime' : (type ?? section))

  const yearInput = useRef<HTMLInputElement>(null)
  useEffect(() => void (yearInput.current!.value = year ?? ''), [year])

  const setFilters = (filters: Record<string, string | null>): void => {
    const next = new URLSearchParams(params)
    for (const [name, value] of Object.entries(filters)) {
      if (value) next.set(name, value)
      else next.delete(name)
    }
    setParams(next, { replace: true })
  }

  const genreItems = [
    { value: '', label: t('catalog.all-genres') },
    ...genres
      .filter((g) => !anime || g.id !== ANIMATION)
      .map((g) => ({ value: String(g.id), label: g.name }))
  ]
  const seasonItems = [
    { value: '', label: t('catalog.all-seasons') },
    ...SEASONS.map((s) => ({ value: s, label: t(`catalog.seasons.${s}`) }))
  ]
  const sortItems = sorts.map((s) => ({
    value: s,
    label: t(anime && !isTop(s) ? `catalog.sort.tmdb-${s}` : `catalog.sort.${s}`)
  }))

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3 px-12">
        <h1 className={cn('page-title', !mixed && 'mr-auto')}>
          {theme
            ? t(`collections.theme.${theme}`)
            : service
              ? SERVICES[service].name
              : studio
                ? studioName
                : t(anime ? 'nav.anime' : type === 'tv' ? 'nav.tv' : 'nav.movies')}
        </h1>
        {mixed ? (
          <ToggleGroup
            aria-label={t('person.kind')}
            className="mr-auto"
            value={[type ?? 'all']}
            onValueChange={([next]) => {
              if (!next) return
              setFilters({ type: next === 'all' ? null : next, ...(!top && { genre: null }) })
            }}
          >
            {top ? (
              <ToggleGroupItem value="all">
                <IconLayoutGrid />
                {t('catalog.all')}
              </ToggleGroupItem>
            ) : null}
            <ToggleGroupItem value="tv">
              <IconDeviceTv />
              {t('nav.tv')}
            </ToggleGroupItem>
            <ToggleGroupItem value="movie">
              <IconMovie />
              {t('nav.movies')}
            </ToggleGroupItem>
          </ToggleGroup>
        ) : null}
        <Select
          items={genreItems}
          value={genre ?? ''}
          onValueChange={(value) => setFilters({ genre: value })}
        >
          <SelectTrigger aria-label={t('catalog.genre')} className="min-w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            {genreItems.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          items={sortItems}
          value={sort}
          onValueChange={(value) =>
            setFilters({ sort: value, ...(value && isTop(value) !== top && { genre: null }) })
          }
        >
          <SelectTrigger aria-label={t('catalog.sort.label')} className="min-w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            {sortItems.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {top ? (
          <Select
            items={seasonItems}
            value={season ?? ''}
            onValueChange={(value) => setFilters({ season: value })}
          >
            <SelectTrigger aria-label={t('details.season')} className="min-w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              {seasonItems.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
        <Input
          ref={yearInput}
          type="number"
          min={1900}
          max={2100}
          defaultValue={year}
          placeholder={t('catalog.year')}
          aria-label={t('catalog.year')}
          className="w-24"
          onChange={(e) => {
            const { value } = e.currentTarget
            if (value === '' || value.length === 4) setFilters({ year: value })
          }}
        />
        <Toggle
          variant="outline"
          pressed={fresh}
          onPressedChange={(pressed) => setFilters({ fresh: pressed ? '1' : null })}
        >
          <IconEyeOff />
          {t('catalog.hide-watched')}
        </Toggle>
      </div>
      {items?.length === 0 && !query.hasNextPage ? (
        <p className="px-12">{t('catalog.empty')}</p>
      ) : (
        <Top grid query={{ ...query, data: items }} />
      )}
    </div>
  )
}
