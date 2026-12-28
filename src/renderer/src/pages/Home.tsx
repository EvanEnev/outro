import { useQueries } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import LoadError from '@renderer/components/global/LoadError'
import Forget from '@renderer/components/home/Forget'
import Hero from '@renderer/components/home/Hero'
import PickBanner from '@renderer/components/home/PickBanner'
import Top, { type CardItem } from '@renderer/components/home/Top'
import { detailsQuery } from '@renderer/hooks/useDetails'
import { useDownloaded } from '@renderer/hooks/useDownloaded'
import { useEpisodeDates } from '@renderer/hooks/useEpisodeDates'
import { useFinished } from '@renderer/hooks/useFinished'
import { known } from '@renderer/hooks/usePick'
import { useTopMovies, useTopTv } from '@renderer/hooks/useTop'
import { caughtUp, lastWatched, orderOfDay, similarRows } from '@renderer/lib/home'
import { cardKey, continueWatching, downloadedTitles } from '@renderer/lib/watch'
import { forget, useLibrary } from '@renderer/store/library'
import { useOffline } from '@renderer/store/network'
import { useSettings } from '@renderer/store/settings'

export default function Home(): React.JSX.Element {
  const offline = useOffline()
  const trending = [useTopMovies(), useTopTv()]

  if (!offline && !trending.every((query) => query.isLoadingError)) {
    return <Online movies={trending[0].data} tv={trending[1].data} />
  }
  return (
    <Offline
      onlySaved={offline}
      onRetry={() => trending.forEach((query) => void query.refetch())}
    />
  )
}

function Offline({
  onlySaved,
  onRetry
}: {
  onlySaved: boolean
  onRetry: () => void
}): React.JSX.Element {
  const { t } = useTranslation()
  const downloaded = downloadedTitles(useDownloaded()).map(({ item, episodes }) => ({
    ...item,
    subtitle: episodes ? t('watched.episodes', { count: episodes }) : item.subtitle
  }))
  const here = new Set(downloaded.map(cardKey))
  const unfinished = continueWatching(useLibrary((s) => s.history)).filter(
    (item) => !onlySaved || here.has(cardKey(item))
  )

  return (
    <div className="flex flex-col gap-8">
      {unfinished.length ? (
        <Top
          title={t('home.continue')}
          query={{ data: unfinished }}
          marks={false}
          actions={(item) => <Forget item={item} />}
        />
      ) : null}
      {downloaded.length ? (
        <Top title={t('nav.downloads')} to="/library?list=downloads" query={{ data: downloaded }} />
      ) : null}
      <LoadError onRetry={onRetry} />
    </div>
  )
}

const STARTED = 20
const SEEDS = 4
/** A shorter row looks abandoned, so its cards go to the next one */
const SHORT = 3
const DAY = 24 * 60 * 60 * 1000

function Online({ movies, tv }: { movies?: CardItem[]; tv?: CardItem[] }): React.JSX.Element {
  const { t } = useTranslation()
  const library = useLibrary()
  const { history, favorites, ratings } = library
  const finished = useFinished()
  const language = useSettings((s) => s.contentLanguage)

  const started = continueWatching(history).slice(0, STARTED)
  const pages = useQueries({
    queries: started.map((item) => detailsQuery(item.type, item.id, language))
  })
  const followed = started.filter((item, i) => {
    const { data } = pages[i]
    return data && caughtUp(history, item, data.seasons)
  })
  const toContinue = started.filter((item) => !followed.includes(item))
  const { aired, coming, loading } = useEpisodeDates(followed)

  const touched = known({ favorites: [], history }, finished)
  const today = Math.floor(new Date().getTime() / DAY)
  const waiting = orderOfDay(
    favorites.filter((item) => !touched.has(cardKey(item))),
    today
  )
  const trending = movies?.flatMap((movie, i) => (tv?.[i] ? [movie, tv[i]] : [movie]))

  const settled = pages.every((page) => !page.isPending) && !loading
  // The first one may turn out to be caught up, and the hero must not change before the eyes
  const next = pages[started.indexOf(toContinue[0])]?.isPending ? undefined : toContinue[0]
  const hero = next ?? (settled ? (aired[0] ?? waiting[0] ?? trending?.[0]) : undefined)
  const others = (items: CardItem[]): CardItem[] =>
    items.filter((item) => !hero || cardKey(item) !== cardKey(hero))

  const rest = others(toContinue)
  const episodes = others([...aired, ...coming])
  const fewStarted = rest.length < SHORT
  const fewEpisodes = episodes.length < SHORT
  const listed = [...rest, ...episodes].map(cardKey)
  const yours = [
    ...(fewStarted ? rest : []),
    ...(fewEpisodes
      ? episodes.filter((item) => !rest.some((r) => cardKey(r) === cardKey(item)))
      : []),
    ...others(waiting).filter((item) => !listed.includes(cardKey(item)))
  ]

  const seeds = lastWatched(history, ratings).slice(0, SEEDS)
  const advice = useQueries({
    queries: seeds.map((item) => detailsQuery(item.type, item.id, language))
  })
  const advising = advice.some((a) => a.isPending)
  const rows = advising
    ? []
    : similarRows(
        seeds.map((item, i) => ({ item, similar: advice[i].data?.similar ?? [] })),
        new Set(known(library, finished).keys())
      )

  const remove = (item: CardItem): React.ReactNode =>
    rest.includes(item) ? <Forget item={item} /> : null

  return (
    <div className="flex flex-col gap-8">
      {hero ? (
        <Hero key={cardKey(hero)} item={hero} onRemove={hero === next ? forget : undefined} />
      ) : (
        <div className="-mt-24 h-[72vh] min-h-120" />
      )}
      {fewStarted ? null : (
        <Top title={t('home.continue')} query={{ data: rest }} marks={false} actions={remove} />
      )}
      {fewEpisodes ? null : <Top title={t('home.episodes')} query={{ data: episodes }} />}
      {yours.length ? (
        <Top title={t('home.waiting')} query={{ data: yours }} marks={false} actions={remove} />
      ) : null}
      <PickBanner items={trending} />
      {rows.map(({ item, similar }) => (
        <Top
          key={cardKey(item)}
          title={t('home.because', { title: item.title })}
          query={{ data: similar }}
          marks={false}
        />
      ))}
      {advising || rows.length ? null : (
        <Top title={t('home.trending')} query={{ data: trending }} />
      )}
    </div>
  )
}
