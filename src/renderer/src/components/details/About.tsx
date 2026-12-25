import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import type { CardItem } from '@renderer/components/home/Top'
import { isForeign, type CrewGroup } from '@renderer/lib/crew'
import { formatDate } from '@renderer/lib/watch'
import type { ContentDetails } from '@renderer/pages/Details'

function Links({
  items,
  to
}: {
  items: { id: number; name: string }[]
  to: (id: number) => string
}): React.JSX.Element[] {
  return items.map(({ id, name }, i) => (
    <Fragment key={id}>
      {i ? ', ' : null}
      <Link
        to={to(id)}
        className="focus-visible:ring-ring rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3"
      >
        {name}
      </Link>
    </Fragment>
  ))
}

const Crew = ({ group: { role, people } }: { group: CrewGroup }): React.JSX.Element => (
  <Links items={people} to={(id) => `/person/${id}?role=${role}`} />
)

export default function About({
  type,
  data
}: {
  type: CardItem['type']
  data: ContentDetails
}): React.JSX.Element {
  const { t, i18n } = useTranslation()
  const country = new Intl.DisplayNames(i18n.language, { type: 'region' })
  const money = new Intl.NumberFormat(i18n.language, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0
  })

  const facts = [
    ...data.crew.map((group) => ({ key: `role.${group.role}`, value: <Crew group={group} /> })),
    {
      key: 'about.studio',
      value: data.studios.length ? (
        <Links items={data.studios} to={(id) => `/studio/${id}?type=${type}`} />
      ) : null
    },
    { key: 'about.country', value: data.countries.map((c) => country.of(c)).join(', ') },
    {
      key: 'about.released',
      value: data.releaseDate ? formatDate(data.releaseDate, i18n.language) : null
    },
    { key: 'about.status', value: data.status && t(`about.${data.status}`) },
    { key: 'about.budget', value: data.budget ? money.format(data.budget) : null },
    { key: 'about.revenue', value: data.revenue ? money.format(data.revenue) : null },
    {
      key: 'about.original-title',
      value:
        data.originalTitle === data.title || isForeign(data.originalTitle)
          ? null
          : data.originalTitle
    }
  ].filter((f) => f.value)

  return (
    <section className="flex flex-col gap-4 px-12">
      <h2 className="section-title">{t('about.title')}</h2>
      <dl className="grid grid-cols-[repeat(auto-fill,minmax(--spacing(64),1fr))] gap-x-10 gap-y-5">
        {facts.map(({ key, value }) => (
          <div key={key}>
            <dt className="text-muted-foreground text-sm">{t(key)}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
