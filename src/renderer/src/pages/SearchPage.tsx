import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import People from '@renderer/components/global/People'
import Top from '@renderer/components/home/Top'
import { Button } from '@renderer/components/ui/button'
import { usePeopleSearch, useSearch, useStudioSearch } from '@renderer/hooks/useSearch'

export default function SearchPage(): React.JSX.Element {
  const { t, i18n } = useTranslation()
  const country = new Intl.DisplayNames(i18n.language, { type: 'region' })
  const [params] = useSearchParams()
  const q = params.get('q') ?? ''
  const movies = useSearch('movie', q)
  const shows = useSearch('tv', q)
  const { data: people = [] } = usePeopleSearch(q)
  const { data: studios = [] } = useStudioSearch(q)

  const loaded = movies.data && shows.data
  const anime = [...(shows.data ?? []), ...(movies.data ?? [])].filter((i) => i.anime)
  const more = [movies, shows].filter((s) => s.hasNextPage)
  const both = {
    hasNextPage: more.length > 0,
    isFetchingNextPage: more.some((s) => s.isFetchingNextPage),
    isFetchNextPageError: more.some((s) => s.isFetchNextPageError),
    fetchNextPage: () => more.forEach((s) => void s.fetchNextPage({ cancelRefetch: false }))
  }
  const sections = [
    { title: t('nav.movies'), query: { ...movies, data: movies.data?.filter((i) => !i.anime) } },
    { title: t('nav.tv'), query: { ...shows, data: shows.data?.filter((i) => !i.anime) } },
    { title: t('nav.anime'), query: { ...both, data: loaded ? anime : [] } }
  ].filter(({ query }) => query.data?.length !== 0)

  return (
    <div className="flex flex-col gap-8">
      <h1 className="page-title px-12">
        {t(sections.length || people.length || studios.length ? 'search.results' : 'search.empty', {
          q
        })}
      </h1>
      {sections.map(({ title, query }) => (
        <Top key={title} title={title} query={query} />
      ))}
      {loaded && both.hasNextPage ? (
        <Button
          variant="secondary"
          size="lg"
          className="mx-auto px-6"
          disabled={both.isFetchingNextPage}
          onClick={both.fetchNextPage}
        >
          {t('catalog.more')}
        </Button>
      ) : null}
      {people.length ? (
        <People
          title={t('search.people')}
          people={people.map(({ id, name, photo, knownFor }) => ({
            key: String(id),
            to: `/person/${id}`,
            name,
            note: knownFor.join(', '),
            photo
          }))}
        />
      ) : null}
      {studios.length ? (
        <section className="flex flex-col gap-4 px-12">
          <h2 className="section-title">{t('search.studios')}</h2>
          <ul className="flex flex-wrap gap-3">
            {studios.map(({ id, name, country: code }) => (
              <li key={id}>
                <Button
                  variant="secondary"
                  size="lg"
                  nativeButton={false}
                  render={<Link to={`/studio/${id}`} />}
                >
                  {name}
                  {code ? <span className="text-muted-foreground">{country.of(code)}</span> : null}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
