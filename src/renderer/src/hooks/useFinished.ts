import { cardKey, type WatchedTitle } from '@renderer/lib/watch'
import { useMyShows } from '@renderer/store/myshows'
import { useSync } from '@renderer/store/shikimoriSync'

type Finished = Record<number, WatchedTitle | null>

function join(shikimori: Finished, myshows: Finished): WatchedTitle[] {
  const anime = Object.values(shikimori).filter((f) => f !== null)
  const keys = new Set(anime.map(({ item }) => cardKey(item)))
  const shows = Object.values(myshows).filter((f) => f !== null)
  return [...anime, ...shows.filter(({ item }) => !keys.has(cardKey(item)))]
}

/** Titles finished on Shikimori and MyShows that are not in the history */
export const useFinished = (): WatchedTitle[] =>
  join(
    useSync((s) => s.finished),
    useMyShows((s) => s.finished)
  )

export const getFinished = (): WatchedTitle[] =>
  join(useSync.getState().finished, useMyShows.getState().finished)
