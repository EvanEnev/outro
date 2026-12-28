import type { Cast, Images, ProductionCompany, ProductionCountry, Video } from 'tmdb-ts'
import tmdb from '@renderer/api/tmdb'
import { ANIMATION, movieCard, tvCard } from '@renderer/api/cards'
import { imageUrl } from '@renderer/api/images'
import { ageRating } from '@renderer/lib/age'
import { universeOf } from '@renderer/lib/collections'
import { pickCrew, readableNames } from '@renderer/lib/crew'
import { searchTitles } from '@renderer/lib/torrents'
import { fromTmdb, lastAired, toSeasons, type EpisodeRef, type Season } from '@renderer/lib/watch'
import { ContentDetails, Episode } from '@renderer/pages/Details'
import type { Config } from '../../../shared/config'

function pickLogo({ logos }: Images, language: string): string | null {
  const logo =
    logos.find((l) => l.iso_639_1 === language) ?? logos.find((l) => l.iso_639_1 === 'en')
  return imageUrl(logo?.file_path ?? null, 'original')
}

function pickTrailer(videos: Video[]): string | null {
  const trailer = videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer')
  return trailer ? `https://www.youtube.com/watch?v=${trailer.key}` : null
}

const pickCast = (cast: Cast[]): ContentDetails['cast'] =>
  cast.slice(0, 12).map((c) => ({
    creditId: c.credit_id,
    id: c.id,
    name: c.name,
    character: c.character,
    photo: imageUrl(c.profile_path, 'w300_and_h300_face')
  }))

const pickProduction = (res: {
  production_companies: ProductionCompany[]
  production_countries: ProductionCountry[]
}): Pick<ContentDetails, 'studios' | 'countries'> => ({
  studios: res.production_companies.slice(0, 3).map(({ id, name }) => ({ id, name })),
  countries: res.production_countries.map((c) => c.iso_3166_1)
})

const pickIds = (ids: {
  imdb_id?: string | null
  wikidata_id?: string | null
}): Pick<ContentDetails, 'imdb' | 'wikidata'> => ({
  imdb: ids.imdb_id || null,
  wikidata: ids.wikidata_id || null
})

const STATUSES: Record<string, ContentDetails['status']> = {
  'Returning Series': 'returning',
  Ended: 'ended',
  Canceled: 'canceled'
}

const japaneseTitle = (
  res: { original_language: string; genres: { id: number }[] },
  title: string
): string | null =>
  res.original_language === 'ja' && res.genres.some((g) => g.id === ANIMATION) ? title : null

export async function getMovie(id: number, contentLanguage: string): Promise<ContentDetails> {
  const language = contentLanguage.split('-')[0]
  const [res, images, english] = await Promise.all([
    tmdb.movies.details(
      id,
      [
        'credits',
        'videos',
        'recommendations',
        'translations',
        'keywords',
        'external_ids',
        'release_dates'
      ],
      contentLanguage
    ),
    tmdb.movies.images(id, { include_image_language: [language, 'en'] }),
    tmdb.movies.details(id, ['videos', 'credits'])
  ])

  return {
    id: res.id,
    title: res.title,
    originalTitle: res.original_title,
    searchTitles: searchTitles(
      res.title,
      res.original_title,
      res.translations.translations.find((t) => t.iso_639_1 === 'en')?.data.title
    ),
    japanese: japaneseTitle(res, res.original_title),
    poster: imageUrl(res.poster_path ?? null),
    background: imageUrl(res.backdrop_path, 'original'),
    description: res.overview,
    releaseDate: res.release_date,
    ageRating: ageRating(
      res.release_dates.results.flatMap((r) =>
        r.release_dates.map((d) => ({ country: r.iso_3166_1, rating: d.certification }))
      ),
      contentLanguage
    ),
    genres: res.genres.map((g) => g.name),
    vote: {
      average: res.vote_average,
      count: res.vote_count
    },
    logo: pickLogo(images, language),
    runtime: res.runtime
      ? { hours: Math.trunc(res.runtime / 60), minutes: res.runtime % 60 }
      : null,
    seasons: [],
    cast: pickCast(readableNames(res.credits.cast, english.credits.cast)),
    crew: pickCrew(readableNames(res.credits.crew, english.credits.crew)),
    ...pickProduction(res),
    status: null,
    budget: res.budget,
    revenue: res.revenue,
    trailer: pickTrailer([...res.videos.results, ...english.videos.results]),
    similar: res.recommendations.results.map(movieCard),
    franchise: res.belongs_to_collection?.id ?? null,
    universe: universeOf(res.keywords.keywords),
    ...pickIds(res.external_ids)
  }
}

export async function getTv(id: number, contentLanguage: string): Promise<ContentDetails> {
  const language = contentLanguage.split('-')[0]
  const [res, images, english] = await Promise.all([
    tmdb.tvShows.details(
      id,
      [
        'credits',
        'aggregate_credits',
        'videos',
        'recommendations',
        'translations',
        'external_ids',
        'content_ratings'
      ],
      contentLanguage
    ),
    tmdb.tvShows.images(id, { include_image_language: [language, 'en'] }),
    tmdb.tvShows.details(id, ['videos', 'aggregate_credits'])
  ])
  const { translations } = res as unknown as {
    translations: { translations: { iso_639_1: string; data: { name?: string } }[] }
  }
  const last = res.last_episode_to_air as typeof res.last_episode_to_air | null
  const japanese = japaneseTitle(res, res.original_name)
  const seasons = res.seasons.filter((s) => s.episode_count > 0)
  const regular = seasons.filter((s) => s.season_number > 0)
  const airDates =
    japanese && regular.length === 1
      ? (
          await tmdb.tvSeasons.details({ tvShowID: id, seasonNumber: regular[0].season_number })
        ).episodes.map((e) => e.air_date)
      : undefined

  return {
    id: res.id,
    title: res.name,
    originalTitle: res.original_name,
    searchTitles: searchTitles(
      res.name,
      res.original_name,
      translations.translations.find((t) => t.iso_639_1 === 'en')?.data.name
    ),
    japanese,
    poster: imageUrl(res.poster_path),
    background: imageUrl(res.backdrop_path, 'original'),
    description: res.overview,
    releaseDate: res.first_air_date,
    ageRating: ageRating(
      res.content_ratings.results.map((r) => ({ country: r.iso_3166_1, rating: r.rating })),
      contentLanguage
    ),
    genres: res.genres.map((g) => g.name),
    vote: {
      average: res.vote_average,
      count: res.vote_count
    },
    logo: pickLogo(images, language),
    runtime: null,
    seasons: toSeasons(
      seasons.map((s) => ({
        number: s.season_number,
        name: s.name,
        episodes: s.episode_count,
        start: s.air_date
      })),
      last ? { season: last.season_number, episode: last.episode_number } : undefined,
      airDates
    ),
    cast: pickCast(readableNames(res.credits.cast, english.aggregate_credits.cast)),
    crew: pickCrew([
      ...readableNames(res.created_by, english.created_by).map(({ id, name }) => ({
        id,
        name,
        job: 'Creator'
      })),
      ...readableNames(res.aggregate_credits.crew, english.aggregate_credits.crew).flatMap(
        ({ id, name, jobs }) =>
          jobs.map((j) => ({ id, name, job: j.job, episodes: j.episode_count }))
      )
    ]),
    ...pickProduction(res),
    status: STATUSES[res.status] ?? null,
    budget: 0,
    revenue: 0,
    trailer: pickTrailer([...res.videos.results, ...english.videos.results]),
    similar: res.recommendations.results.map(tvCard),
    franchise: null,
    universe: null,
    ...pickIds(res.external_ids)
  }
}

const DAY = 24 * 60 * 60 * 1000
const FRESH = 14 * DAY
const SOON = 30 * DAY

export interface DatedEpisode {
  episode: EpisodeRef
  date: string
}

/** The episode that is just out and the one that is coming soon */
export async function getEpisodeDates(
  id: number,
  contentLanguage: string
): Promise<{ aired?: DatedEpisode; coming?: DatedEpisode }> {
  const res = await tmdb.tvShows.details(id)
  const last = res.last_episode_to_air as { air_date?: string } | null
  const next = res.next_episode_to_air as {
    air_date?: string
    season_number: number
    episode_number: number
  } | null
  const fresh = last?.air_date && Date.now() - Date.parse(last.air_date) <= FRESH
  const soon = next?.air_date && Date.parse(next.air_date) - Date.now() <= SOON
  if (!fresh && !soon) return {}

  const { seasons } = await getTv(id, contentLanguage)
  const episode = fresh ? lastAired(seasons) : undefined
  return {
    aired: episode && { episode, date: last!.air_date! },
    coming: soon
      ? {
          episode: fromTmdb(seasons, { season: next.season_number, episode: next.episode_number }),
          date: next.air_date!
        }
      : undefined
  }
}

export async function getEpisodes(
  tvShowID: number,
  { name, source, episodes }: Season,
  language: Config['contentLanguage']
): Promise<Episode[]> {
  const res = await tmdb.tvSeasons.details({ tvShowID, seasonNumber: source.season }, undefined, {
    language
  })
  return res.episodes
    .map((e) => ({
      number: e.episode_number - source.offset,
      name: e.name,
      still: imageUrl(e.still_path, 'w300'),
      runtime: e.runtime,
      airDate: e.air_date as string | null
    }))
    .filter((e) => name !== null || (e.number >= 1 && e.number <= episodes))
}
