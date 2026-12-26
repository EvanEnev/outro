import { useState } from 'react'
import {
  IconBulb,
  IconChevronDown,
  IconChevronUp,
  IconMovie,
  IconTrophy,
  type Icon
} from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import type { Person } from '@renderer/api/person'
import type { CardItem } from '@renderer/components/home/Top'
import { Button } from '@renderer/components/ui/button'
import { parseBiography, type Mention } from '@renderer/lib/biography'
import { sameTitle } from '@renderer/lib/letterboxd'

const LONG = 600

function Block({
  icon: Icon,
  title,
  children
}: {
  icon: Icon
  title: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <section className="bg-card flex min-w-0 flex-col gap-4 rounded-xl p-5">
      <h2 className="flex items-center gap-2 font-semibold">
        <Icon className="text-muted-foreground size-5 shrink-0" />
        {title}
      </h2>
      {children}
    </section>
  )
}

function Project({
  project: { name, year },
  works
}: {
  project: Mention
  works: CardItem[]
}): React.JSX.Element {
  const same = works.filter((w) => sameTitle(w.title, name))
  const work = same.find((w) => year && w.subtitle?.startsWith(year)) ?? same[0]
  const text = (
    <>
      <span className="truncate">{name}</span>
      <span className="text-muted-foreground">{year}</span>
    </>
  )
  return work ? (
    <Button
      variant="secondary"
      nativeButton={false}
      className="max-w-full"
      render={<Link to={`/${work.type}/${work.id}`} />}
    >
      {text}
    </Button>
  ) : (
    <span className="flex h-9 max-w-full items-center gap-2 px-1 text-sm">{text}</span>
  )
}

export default function Biography({ data }: { data: Person }): React.JSX.Element {
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState(false)
  const { about, awards, projects, facts } = parseBiography(data.biography)
  const byName = Map.groupBy(awards, (award) => award.name)
  const works = data.works.flatMap((w) => [...w.movies, ...w.shows])
  const long = about.length > LONG

  return (
    <>
      {about ? (
        <p
          className={`text-foreground/85 max-w-[70ch] leading-relaxed whitespace-pre-line ${long && !expanded ? 'line-clamp-6' : ''}`}
        >
          {about}
        </p>
      ) : null}
      {long ? (
        <Button variant="secondary" onClick={() => setExpanded(!expanded)}>
          {expanded ? <IconChevronUp /> : <IconChevronDown />}
          {t(expanded ? 'person.less' : 'person.more')}
        </Button>
      ) : null}
      {awards.length || projects.length || facts ? (
        <div className="@container w-full max-w-5xl">
          <div className="grid gap-4 @2xl:grid-cols-2">
            {awards.length ? (
              <Block icon={IconTrophy} title={t('person.awards')}>
                <dl className="flex flex-col gap-3">
                  {[...byName].map(([name, list]) => (
                    <div key={name}>
                      <dt>{name}</dt>
                      {list.map(({ work, year }, i) => (
                        <dd key={i} className="text-muted-foreground text-sm">
                          {[work, year].filter(Boolean).join(', ')}
                        </dd>
                      ))}
                    </div>
                  ))}
                </dl>
              </Block>
            ) : null}
            {projects.length ? (
              <Block icon={IconMovie} title={t('person.projects')}>
                <div className="flex flex-wrap gap-2">
                  {projects.map((project, i) => (
                    <Project key={i} project={project} works={works} />
                  ))}
                </div>
              </Block>
            ) : null}
            {facts ? (
              <div className="@2xl:col-span-full">
                <Block icon={IconBulb} title={t('person.fact')}>
                  <p className="text-foreground/85 max-w-[70ch] leading-relaxed whitespace-pre-line">
                    {facts}
                  </p>
                </Block>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  )
}
