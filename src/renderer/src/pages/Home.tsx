import { useTranslation } from 'react-i18next'
import PickBanner from '@renderer/components/home/PickBanner'
import Top from '@renderer/components/home/Top'
import { useNewEpisodes } from '@renderer/hooks/useNewEpisodes'
import { useTopAnime, useTopMovies, useTopTv } from '@renderer/hooks/useTop'
import { continueWatching } from '@renderer/lib/watch'
import { forget, useLibrary } from '@renderer/store/library'

export default function Home(): React.JSX.Element {
  const { t } = useTranslation()
  const movies = useTopMovies()
  const tv = useTopTv()
  const airing = useTopAnime('airing')
  const anime = useTopAnime('mal')
  const fresh = useNewEpisodes()
  const unfinished = continueWatching(useLibrary((s) => s.history))

  return (
    <div className="flex flex-col gap-8">
      {unfinished.length ? (
        <Top title={t('home.continue')} query={{ data: unfinished }} onRemove={forget} />
      ) : null}
      {fresh.length ? <Top title={t('home.new-episodes')} query={{ data: fresh }} /> : null}
      <PickBanner items={movies.data} />
      <Top title={t('home.movies')} query={movies} />
      <Top title={t('home.tv')} query={tv} />
      <Top title={t('home.airing')} query={airing} />
      <Top title={t('home.anime')} query={anime} />
    </div>
  )
}
