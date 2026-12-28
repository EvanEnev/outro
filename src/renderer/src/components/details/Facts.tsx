import { useTranslation } from 'react-i18next'
import type { CardItem } from '@renderer/components/home/Top'
import { useScores } from '@renderer/hooks/useScores'
import type { ContentDetails } from '@renderer/pages/Details'

export default function Facts({
  type,
  data,
  genres = 2
}: {
  type: CardItem['type']
  data: ContentDetails
  genres?: number
}): React.JSX.Element {
  const { t } = useTranslation()
  const { kinopoisk, imdb } = useScores(data.wikidata)
  const facts = [
    data.releaseDate?.slice(0, 4),
    data.ageRating,
    type === 'tv' &&
      t('details.seasons', { count: data.seasons.filter((s) => s.number > 0).length }),
    data.runtime &&
      t(data.runtime.hours ? 'details.runtime' : 'details.runtime-short', data.runtime),
    data.genres.slice(0, genres).join(', '),
    kinopoisk && t('details.kinopoisk', { score: kinopoisk.toFixed(1) }),
    imdb && `IMDb ${imdb.toFixed(1)}`
  ].filter(Boolean)

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
      {data.vote.count ? (
        <span className="font-semibold text-yellow-400">★ {data.vote.average.toFixed(1)}</span>
      ) : null}
      {facts.map((fact) => (
        <span key={String(fact)}>{fact}</span>
      ))}
    </div>
  )
}
