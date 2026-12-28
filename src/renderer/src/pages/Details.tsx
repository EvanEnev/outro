import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useDetails } from '@renderer/hooks/useDetails'
import { useSearchTitles } from '@renderer/hooks/useSearchTitles'
import { useWatch } from '@renderer/hooks/useWatch'
import { saveOpened } from '@renderer/store/saving'
import { cancelDubbing } from '@renderer/store/watching'
import TmdbImage from '@renderer/components/global/TmdbImage'
import About from '@renderer/components/details/About'
import Cast from '@renderer/components/details/Cast'
import Episodes from '@renderer/components/details/Episodes'
import Neighbors from '@renderer/components/details/Neighbors'
import Facts from '@renderer/components/details/Facts'
import Parts from '@renderer/components/details/Parts'
import Rating from '@renderer/components/details/Rating'
import ShikimoriStatus from '@renderer/components/details/ShikimoriStatus'
import TorrentStatus from '@renderer/components/details/TorrentStatus'
import LoadBar from '@renderer/components/global/LoadBar'
import WatchDrawer from '@renderer/components/details/WatchDrawer'
import Top, { CardItem } from '@renderer/components/home/Top'
import FadeImage from '@renderer/components/global/FadeImage'
import LoadError from '@renderer/components/global/LoadError'
import { Button } from '@renderer/components/ui/button'
import { Skeleton } from '@renderer/components/ui/skeleton'
import {
  airedEpisodes,
  allWatched,
  cardKey,
  entryKey,
  formatTime,
  isFinished,
  lastEntry,
  nextEpisode,
  type Season
} from '@renderer/lib/watch'
import type { Theme } from '@renderer/lib/collections'
import type { CrewGroup } from '@renderer/lib/crew'
import { animeByDate } from '@renderer/lib/shikimori'
import { cn } from '@renderer/lib/utils'
import { setWatched, setWatchedAll, toggleFavorite, useLibrary } from '@renderer/store/library'
import { requestSync } from '@renderer/store/shikimoriSync'
import {
  IconBookmark,
  IconBookmarkFilled,
  IconBrandYoutube,
  IconCheck,
  IconChevronDown,
  IconPlayerPlayFilled,
  IconReplace,
  IconX
} from '@tabler/icons-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'

export interface ContentDetails {
  id: number
  title: string
  originalTitle: string
  searchTitles: string[]
  japanese: string | null
  poster: string | null
  background: string | null
  description: string | null
  releaseDate: string | null
  ageRating: string | null
  genres: string[]
  vote: {
    average: number
    count: number
  }
  logo: string | null
  runtime: {
    hours: number
    minutes: number
  } | null
  seasons: Season[]
  cast: { creditId: string; id: number; name: string; character: string; photo: string | null }[]
  crew: CrewGroup[]
  studios: { id: number; name: string }[]
  countries: string[]
  status: 'returning' | 'ended' | 'canceled' | null
  budget: number
  revenue: number
  trailer: string | null
  similar: CardItem[]
  franchise: number | null
  universe: Theme | null
  imdb: string | null
  wikidata: string | null
}

export interface Episode {
  number: number
  name: string
  still: string | null
  runtime: number | null
  airDate: string | null
}

const ACTION =
  "title-action h-12 px-6 text-base duration-200 motion-reduce:transition-none [&_svg:not([class*='size-'])]:size-5"

export default function Details({ type }: { type: CardItem['type'] }): React.JSX.Element {
  const { id } = useParams()
  const { data, isLoadingError, refetch } = useDetails(type, Number(id))
  const [waited] = useState(!data)

  return (
    <>
      {isLoadingError ? (
        <LoadError onRetry={refetch} />
      ) : !data ? (
        <Skeleton className="mx-12 h-80 max-w-2xl" />
      ) : (
        <div className={waited ? 'animate-appear' : undefined}>
          <Title key={`${type}-${id}`} type={type} data={data} />
        </div>
      )}
      <Neighbors type={type} id={Number(id)} />
    </>
  )
}

function Title({
  type,
  data
}: {
  type: CardItem['type']
  data: ContentDetails
}): React.JSX.Element {
  const { t } = useTranslation()
  const { favorites, history, ratings } = useLibrary()
  const year = data.releaseDate?.slice(0, 4)
  const item: CardItem = {
    id: data.id,
    type,
    title: data.title,
    subtitle: year,
    poster: data.poster,
    anime: data.japanese !== null
  }
  const { opening, dubbing, loading, picking, setPicking, watch, ...sources } = useWatch(
    item,
    data.seasons
  )
  const { open, openTorrent, openFile, openLink, listLink } = sources
  const titles = useSearchTitles(data, type, picking?.episode?.season, picking !== null)

  const below = useRef<HTMLDivElement>(null)
  const [p, setP] = useState(0)
  useEffect(() => {
    const onScroll = (): void => setP(Math.min(window.scrollY / window.innerHeight, 1))
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const isFavorite = favorites.some((f) => cardKey(f) === cardKey(item))
  const last = lastEntry(history, item)
  const episode = nextEpisode(data.seasons, last)
  const entry = history[entryKey(item, episode)]
  const resumeAt = entry && !isFinished(entry) ? entry.position : 0

  const all = type === 'tv' ? airedEpisodes(data.seasons) : [undefined]
  const watched = allWatched(history, item, all)
  const watchedLabel = type === 'tv' ? 'details.watched-all' : 'details.watched'
  const [asked, setAsked] = useState(false)
  const clearing = asked && watched
  const toggleWatched = (): void => {
    if (type === 'tv' && watched && !asked) return setAsked(true)
    setAsked(false)
    if (type === 'tv') setWatchedAll(item, !watched, all)
    else setWatched(item, !watched)
  }

  const openPage = useEffectEvent(() => data.japanese && requestSync(item))
  useEffect(() => void openPage(), [])

  return (
    <div className="-mt-24">
      <div className="fixed inset-0 -z-10 overflow-hidden">
        {data.background ? (
          <>
            <FadeImage src={data.background} className="h-full w-full object-cover" />
            <TmdbImage
              src={data.background}
              alt=""
              className="absolute inset-0 h-full w-full scale-110 object-cover blur-xl"
              style={{ opacity: p }}
            />
          </>
        ) : null}
        <div className="from-background/60 absolute inset-x-0 top-0 h-32 bg-linear-to-b to-transparent" />
        <div className="from-background/85 absolute inset-0 bg-radial-[90%_90%_at_0%_100%] to-transparent" />
        <div className="from-background absolute inset-0 bg-linear-to-t via-transparent to-35%" />
        <div className="bg-background absolute inset-0" style={{ opacity: p * 0.75 }} />
      </div>

      <section className="relative flex min-h-screen w-full flex-col items-start justify-end gap-5 px-12 pt-24 pb-16">
        {data.logo ? (
          <FadeImage
            src={data.logo}
            alt={data.title}
            className="max-h-44 w-auto max-w-md object-contain object-left"
          />
        ) : (
          <h1 className="font-heading max-w-3xl text-5xl font-bold tracking-tight text-balance">
            {data.title}
          </h1>
        )}
        <Facts type={type} data={data} />
        <div className="mt-2 flex flex-wrap gap-3">
          <Button
            className="h-12 px-7 text-base"
            size="lg"
            disabled={opening}
            onClick={() => watch(episode)}
          >
            <IconPlayerPlayFilled />
            {opening
              ? t(dubbing ? 'kodik.dubbing' : 'player.opening')
              : [
                  t(resumeAt ? 'details.continue' : 'details.watch'),
                  episode && `S${episode.season}E${episode.episode}`,
                  resumeAt ? formatTime(resumeAt) : null
                ]
                  .filter(Boolean)
                  .join(' ')}
          </Button>
          {dubbing ? (
            <Button
              className={ACTION}
              size="lg"
              variant="secondary"
              data-single=""
              title={t('kodik.cancel')}
              onClick={cancelDubbing}
            >
              <IconX />
              <span>{t('kodik.cancel')}</span>
            </Button>
          ) : entry ? (
            <Button
              className={ACTION}
              size="lg"
              variant="secondary"
              disabled={opening}
              onClick={() => setPicking({ episode })}
            >
              <IconReplace />
              <span>{t('player.other')}</span>
            </Button>
          ) : null}
          <Button
            className={ACTION}
            size="lg"
            variant="secondary"
            aria-pressed={isFavorite}
            onClick={() => toggleFavorite(item)}
          >
            {isFavorite ? <IconBookmarkFilled /> : <IconBookmark />}
            <span>{t(isFavorite ? 'details.favorited' : 'details.favorite')}</span>
          </Button>
          {all.length ? (
            <Button
              className={ACTION}
              size="lg"
              variant="secondary"
              data-single={clearing ? 'open' : ''}
              aria-pressed={watched}
              title={clearing ? undefined : t(watchedLabel)}
              onClick={toggleWatched}
              onBlur={() => setAsked(false)}
            >
              <IconCheck className={cn('transition-colors', watched && 'text-yellow-400')} />
              <span>{t(clearing ? 'details.clear-watched' : watchedLabel)}</span>
            </Button>
          ) : null}
          {last || ratings[cardKey(item)] ? <Rating item={item} /> : null}
          {data.trailer ? (
            <Button
              className={ACTION}
              size="lg"
              variant="secondary"
              nativeButton={false}
              render={<a href={data.trailer} target="_blank" rel="noreferrer" />}
            >
              <IconBrandYoutube />
              <span>{t('details.trailer')}</span>
            </Button>
          ) : null}
          {type === 'movie' ? (
            <ShikimoriStatus
              item={item}
              data={data}
              pick={(anime) => {
                const film = animeByDate(anime, 'movie', data.releaseDate)
                return film ? [{ anime: film, offset: 0 }] : []
              }}
              className="bg-secondary h-12 px-5 text-base data-[size=default]:h-12"
            />
          ) : null}
        </div>
        {dubbing ? (
          <LoadBar label={t(`load.${dubbing.stage}`)} share={dubbing.share} className="max-w-md" />
        ) : loading ? (
          <TorrentStatus hash={loading} label={t('load.start')} />
        ) : null}
        {p < 0.2 ? (
          <Button
            variant="ghost"
            className="motion-safe:animate-nudge absolute bottom-3 left-1/2 size-10 -translate-x-1/2 rounded-full"
            style={{ opacity: 1 - p * 5 }}
            aria-label={t('details.down')}
            title={t('details.down')}
            onClick={() => {
              const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
              below.current?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' })
            }}
          >
            <IconChevronDown className="size-6" />
          </Button>
        ) : null}
      </section>

      <div ref={below} className="flex flex-col gap-12">
        {data.description ? (
          <p className="text-foreground/85 max-w-[75ch] px-12 text-lg leading-relaxed">
            {data.description}
          </p>
        ) : null}
        {episode ? (
          <Episodes
            item={item}
            details={data}
            initialSeason={episode.season}
            disabled={opening}
            onWatch={watch}
          />
        ) : null}
        <About type={type} data={data} />
        {data.cast.length ? <Cast cast={data.cast} /> : null}
        <Parts item={item} data={data} />
        {data.similar.length ? (
          <Top title={t('details.similar')} query={{ data: data.similar }} />
        ) : null}
      </div>

      <WatchDrawer
        item={item}
        titles={titles}
        queries={titles?.map((s) => (type === 'movie' && year ? `${s} ${year}` : s))}
        seasons={data.seasons}
        picking={picking}
        disabled={opening}
        dubbing={dubbing}
        loading={loading}
        onPicking={setPicking}
        onSource={(source) => void open(source, picking?.episode)}
        onFile={(hash, file, episode) => void openFile(hash, file, episode)}
        onTorrent={(hash) => void openTorrent(hash, picking?.episode)}
        onLink={(link) => void openLink(link, picking?.episode)}
        onSave={(link) =>
          void listLink(link, picking?.episode)
            .then(() => saveOpened(item))
            .catch(console.error)
        }
      />
    </div>
  )
}
