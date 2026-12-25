import { useTranslation } from 'react-i18next'
import Top, { CardItem } from '@renderer/components/home/Top'
import { useCatalog } from '@renderer/hooks/useCatalog'
import { useAnimeParts, useFranchise } from '@renderer/hooks/useFranchises'
import { THEMES, type Theme } from '@renderer/lib/collections'
import type { ContentDetails } from '@renderer/pages/Details'

function Collection({ id }: { id: number }): React.JSX.Element | null {
  const { data } = useFranchise(id)
  if (!data || data.movies.length < 2) return null
  return <Top title={data.title} to={`/franchise/${id}`} query={{ data: data.movies }} />
}

function Universe({ theme }: { theme: Theme }): React.JSX.Element {
  const { t } = useTranslation()
  const query = useCatalog('movie', { sort: 'popular', keyword: THEMES[theme].keyword })
  return <Top title={t(`collections.theme.${theme}`)} to={`/theme/${theme}`} query={query} />
}

function Anime({
  item,
  franchise
}: {
  item: CardItem
  franchise: number | null
}): React.JSX.Element | null {
  const { t } = useTranslation()
  const { data, isLoading } = useAnimeParts(item)
  if (isLoading) return null
  if (data && data.length > 1) return <Top title={t('details.parts')} query={{ data }} />
  return franchise ? <Collection id={franchise} /> : null
}

export default function Parts({
  item,
  data: { franchise, universe }
}: {
  item: CardItem
  data: ContentDetails
}): React.JSX.Element {
  return (
    <>
      {item.anime ? (
        <Anime item={item} franchise={franchise} />
      ) : franchise ? (
        <Collection id={franchise} />
      ) : null}
      {universe ? <Universe theme={universe} /> : null}
    </>
  )
}
