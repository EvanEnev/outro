import { useState } from 'react'
import {
  IconChevronDown,
  IconChevronUp,
  IconDeviceTv,
  IconMovie,
  IconUser
} from '@tabler/icons-react'
import { useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Person as PersonData } from '@renderer/api/person'
import FadeImage from '@renderer/components/global/FadeImage'
import LoadError from '@renderer/components/global/LoadError'
import Top from '@renderer/components/home/Top'
import { Button } from '@renderer/components/ui/button'
import { Skeleton } from '@renderer/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@renderer/components/ui/toggle-group'
import { usePerson } from '@renderer/hooks/usePerson'
import { formatDate, fullYears } from '@renderer/lib/watch'

const LONG_BIOGRAPHY = 600

export default function Person(): React.JSX.Element {
  const { id } = useParams()
  const { data, isLoadingError, refetch } = usePerson(Number(id))
  const [waited] = useState(!data)

  if (isLoadingError) return <LoadError onRetry={refetch} />
  if (!data) return <Skeleton className="mx-12 h-80 max-w-2xl" />
  return (
    <div className={waited ? 'animate-appear' : undefined}>
      <Profile key={id} data={data} />
    </div>
  )
}

function Profile({ data }: { data: PersonData }): React.JSX.Element {
  const { t, i18n } = useTranslation()
  const [expanded, setExpanded] = useState(false)
  const [params, setParams] = useSearchParams()
  const work = data.works.find((w) => w.role === params.get('role')) ?? data.works[0]
  const kinds = (['movies', 'shows'] as const).filter((k) => work?.[k].length)
  const kind = kinds.find((k) => k === params.get('kind')) ?? kinds[0]
  const choose = (name: string, value: string | undefined): void => {
    if (!value) return
    const next = new URLSearchParams(params)
    next.set(name, value)
    setParams(next, { replace: true, state: { keepScroll: true } })
  }

  const date = (value: string): string => formatDate(value, i18n.language)
  const age =
    data.birthday &&
    t('person.age', { count: fullYears(data.birthday, data.deathday ?? new Date().toISOString()) })

  const facts = [
    { label: t('person.born'), value: data.birthday && date(data.birthday) },
    { label: t('person.died'), value: data.deathday && date(data.deathday) },
    { label: t('person.place'), value: data.birthplace }
  ].filter((f) => f.value)
  const long = data.biography.length > LONG_BIOGRAPHY

  return (
    <div className="flex flex-col gap-12">
      <div className="flex gap-10 px-12">
        <div className="bg-muted relative aspect-2/3 w-60 shrink-0 self-start overflow-hidden rounded-lg">
          {data.photo ? (
            <FadeImage src={data.photo} className="size-full object-cover" />
          ) : (
            <IconUser className="text-muted-foreground absolute inset-0 m-auto size-16" />
          )}
        </div>
        <div className="flex flex-col items-start gap-5">
          <h1 className="font-heading text-5xl font-bold tracking-tight">{data.name}</h1>
          <dl className="flex flex-wrap gap-x-10 gap-y-3">
            {facts.map(({ label, value }, i) => (
              <div key={label}>
                <dt className="text-muted-foreground text-sm">{label}</dt>
                <dd>
                  {value}
                  {age && i === (data.deathday ? 1 : 0) ? `, ${age}` : null}
                </dd>
              </div>
            ))}
          </dl>
          {data.biography ? (
            <p
              className={`text-foreground/85 max-w-[70ch] leading-relaxed whitespace-pre-line ${long && !expanded ? 'line-clamp-6' : ''}`}
            >
              {expanded ? data.biography : data.biography.replace(/\s*\n\s*/g, '\n')}
            </p>
          ) : null}
          {long ? (
            <Button variant="secondary" onClick={() => setExpanded(!expanded)}>
              {expanded ? <IconChevronUp /> : <IconChevronDown />}
              {t(expanded ? 'person.less' : 'person.more')}
            </Button>
          ) : null}
        </div>
      </div>

      {work ? (
        <section className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-3 px-12">
            <ToggleGroup
              aria-label={t('role.label')}
              className="flex-wrap"
              size="lg"
              value={[work.role]}
              onValueChange={([next]) => choose('role', next)}
            >
              {data.works.map(({ role }) => (
                <ToggleGroupItem key={role} value={role} className="px-4 text-base">
                  {t(`role.${role}`)}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <ToggleGroup
              aria-label={t('person.kind')}
              value={[kind]}
              onValueChange={([next]) => choose('kind', next)}
            >
              {kinds.map((k) => (
                <ToggleGroupItem key={k} value={k}>
                  {k === 'movies' ? <IconMovie /> : <IconDeviceTv />}
                  {t(`person.${k}`, { count: work[k].length })}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <Top grid query={{ data: work[kind] }} />
        </section>
      ) : (
        <p className="px-12">{t('person.empty')}</p>
      )}
    </div>
  )
}
