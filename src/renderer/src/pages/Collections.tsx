import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { imageUrl } from '@renderer/api/images'
import FadeImage from '@renderer/components/global/FadeImage'
import LoadError from '@renderer/components/global/LoadError'
import Search from '@renderer/components/global/Search'
import { More } from '@renderer/components/home/Top'
import { Skeleton } from '@renderer/components/ui/skeleton'
import { useFranchises } from '@renderer/hooks/useFranchises'
import { SERVICES, THEMES, type Service, type Theme } from '@renderer/lib/collections'

const GRID = 'grid grid-cols-[repeat(auto-fill,minmax(--spacing(52),1fr))] gap-5 px-12'

export default function Collections(): React.JSX.Element {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const franchises = useFranchises(q)
  const themes = (Object.keys(THEMES) as Theme[])
    .map((name) => ({ name, title: t(`collections.theme.${name}`) }))
    .filter(({ title }) => title.toLowerCase().includes(q.toLowerCase()))

  const services = (Object.keys(SERVICES) as Service[]).filter((key) =>
    SERVICES[key].name.toLowerCase().includes(q.toLowerCase())
  )

  const { data, isFetchingNextPage, isLoadingError, hasNextPage, refetch } = franchises
  const waiting = !data || isFetchingNextPage

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between gap-6 px-12">
        <h1 className="page-title">{t('nav.collections')}</h1>
        <Search
          value={q}
          label={t('collections.search')}
          onSearch={(value) => setParams(value ? { q: value } : {}, { replace: true })}
        />
      </div>
      {themes.length ? (
        <section className="flex flex-col gap-4">
          <h2 className="section-title px-12">{t('collections.themes')}</h2>
          <div className={GRID}>
            {themes.map(({ name, title }) => (
              <Tile
                key={name}
                to={`/theme/${name}`}
                title={title}
                image={imageUrl(THEMES[name].image, 'w780')}
              />
            ))}
          </div>
        </section>
      ) : null}
      {services.length ? (
        <section className="flex flex-col gap-4">
          <h2 className="section-title px-12">{t('collections.services')}</h2>
          <div className={GRID}>
            {services.map((key) => (
              <Tile
                key={key}
                to={`/service/${key}`}
                title={SERVICES[key].name}
                image={imageUrl(SERVICES[key].image, 'w780')}
              />
            ))}
          </div>
        </section>
      ) : null}
      {data?.length === 0 ? (
        themes.length || services.length ? null : (
          <p className="px-12">{t('collections.empty', { q })}</p>
        )
      ) : (
        <section className="flex flex-col gap-4">
          <h2 className="section-title px-12">{t('collections.franchises')}</h2>
          {isLoadingError ? (
            <LoadError onRetry={refetch} />
          ) : (
            <div className={GRID}>
              {data?.map(({ id, title, image }) => (
                <Tile key={id} to={`/franchise/${id}`} title={title} image={image} />
              ))}
              {waiting
                ? Array.from({ length: 10 }, (_, i) => (
                    <Skeleton key={i} className="aspect-2/1 rounded-lg" />
                  ))
                : null}
            </div>
          )}
          {hasNextPage ? <More query={franchises} /> : null}
        </section>
      )}
    </div>
  )
}

function Tile({
  to,
  title,
  image
}: {
  to: string
  title: string
  image: string | null
}): React.JSX.Element {
  return (
    <Link
      to={to}
      className="group/card focus-visible:ring-foreground bg-card relative aspect-2/1 overflow-hidden rounded-lg ring-2 ring-transparent transition-shadow outline-none"
    >
      {image ? (
        <FadeImage
          src={image}
          loading="lazy"
          className="size-full object-cover brightness-60 transition-[opacity,filter] group-hover/card:brightness-90"
        />
      ) : null}
      <span className="font-heading absolute inset-x-4 bottom-3 line-clamp-3 text-lg leading-tight font-semibold text-balance text-shadow-lg/60">
        {title}
      </span>
    </Link>
  )
}
