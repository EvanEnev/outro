import type { EpisodeRef, Season } from '@renderer/lib/watch'

export interface MyShowsEpisode {
  id: number
  seasonNumber: number
  episodeNumber: number
  isSpecial: boolean
}

export interface UserShow {
  show: { id: number }
  watchStatus: 'watching' | 'finished' | 'later' | 'cancelled'
  watchedEpisodes: number
  rating?: number
}

export const statusMark = ({ watchStatus, watchedEpisodes }: UserShow): string =>
  `${watchStatus} ${watchedEpisodes}`

/** MyShows episode numbers → episodes of the app. A season MyShows splits differently is left out */
export function matchEpisodes(
  seasons: Season[],
  episodes: MyShowsEpisode[]
): Map<number, EpisodeRef> {
  const regular = episodes.filter((e) => !e.isSpecial && e.episodeNumber > 0)
  return new Map(
    seasons
      .filter((season) => season.number > 0)
      .flatMap(({ number, first, episodes: total }) => {
        const theirs = regular.filter((e) => e.seasonNumber === number)
        if (theirs.some((e) => e.episodeNumber > total)) return []
        return theirs.map((e): [number, EpisodeRef] => [
          e.id,
          { season: number, episode: first + e.episodeNumber - 1 }
        ])
      })
  )
}

/** Ours are out of 10, theirs are out of 5 */
export const toFive = (rating?: number): number | undefined => rating && Math.ceil(rating / 2)

export interface Changes {
  pull: number[]
  drop: number[]
  push: number[]
  unpush: number[]
}

/** The side that changed since the last sync wins; without a last sync nothing is unmarked */
export function mergeWatched(
  ids: number[],
  local: Set<number>,
  remote: Set<number>,
  agreed: Set<number>
): Changes {
  const changes: Changes = { pull: [], drop: [], push: [], unpush: [] }
  for (const id of ids) {
    if (local.has(id) === remote.has(id)) continue
    if (local.has(id) === agreed.has(id)) changes[remote.has(id) ? 'pull' : 'drop'].push(id)
    else changes[local.has(id) ? 'push' : 'unpush'].push(id)
  }
  return changes
}
