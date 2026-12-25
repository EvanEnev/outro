import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Top from '@renderer/components/home/Top'
import { Button } from '@renderer/components/ui/button'
import { useSearch } from '@renderer/hooks/useSearch'

export default function SearchPage(): React.JSX.Element {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const q = params.get('q') ?? ''
  const movies = useSearch('movie', q)
  const shows = useSearch('tv', q)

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
        {t(sections.length ? 'search.results' : 'search.empty', { q })}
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
    </div>
  )
}
