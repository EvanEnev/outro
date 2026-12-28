import { useTranslation } from 'react-i18next'
import LoadError from '@renderer/components/global/LoadError'
import PickBanner from '@renderer/components/home/PickBanner'
import Top from '@renderer/components/home/Top'
import { useDownloaded } from '@renderer/hooks/useDownloaded'
import { useNewEpisodes } from '@renderer/hooks/useNewEpisodes'
import { useTopAnime, useTopMovies, useTopTv } from '@renderer/hooks/useTop'
import { cardKey, continueWatching, downloadedTitles } from '@renderer/lib/watch'
import { forget, useLibrary } from '@renderer/store/library'
import { useOffline } from '@renderer/store/network'

export default function Home(): React.JSX.Element {
  const { t } = useTranslation()
  const movies = useTopMovies()
  const tv = useTopTv()
  const airing = useTopAnime('airing')
  const anime = useTopAnime('mal')
  const fresh = useNewEpisodes()
  const downloaded = downloadedTitles(useDownloaded()).map(({ item, episodes }) => ({
    ...item,
    subtitle: episodes ? t('watched.episodes', { count: episodes }) : item.subtitle
  }))
  const offline = useOffline()
  const here = new Set(downloaded.map(cardKey))
  const unfinished = continueWatching(useLibrary((s) => s.history)).filter(
    (item) => !offline || here.has(cardKey(item))
  )
  const online = [movies, tv, airing, anime]

  return (
    <div className="flex flex-col gap-8">
      {unfinished.length ? (
        <Top title={t('home.continue')} query={{ data: unfinished }} onRemove={forget} />
      ) : null}
      {downloaded.length && offline ? (
        <Top title={t('nav.downloads')} to="/library?list=downloads" query={{ data: downloaded }} />
      ) : null}
      {fresh.length && !offline ? (
        <Top title={t('home.new-episodes')} query={{ data: fresh }} />
      ) : null}
      {offline || online.every((query) => query.isLoadingError) ? (
        <LoadError onRetry={() => online.forEach((query) => void query.refetch())} />
      ) : (
        <>
          <PickBanner items={movies.data} />
          <Top title={t('home.movies')} query={movies} />
          <Top title={t('home.tv')} query={tv} />
          <Top title={t('home.airing')} query={airing} />
          <Top title={t('home.anime')} query={anime} />
        </>
      )}
    </div>
  )
}
