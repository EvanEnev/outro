import { create } from 'zustand'
import type { CardItem } from '@renderer/components/home/Top'
import { airedEpisodes, cardKey, type EpisodeRef, type Season } from '@renderer/lib/watch'
import { setWatchedAll, toggleFavorite, useLibrary } from '@renderer/store/library'

export type Choice = 'yes' | 'no' | 'seen'

export const ENOUGH = 3

interface Evening {
  liked: CardItem[]
  handled: string[]
  last: { item: CardItem; choice: Choice; episodes: (EpisodeRef | undefined)[] } | null
}

export const useEvening = create<Evening>(() => ({ liked: [], handled: [], last: null }))

export function choose(item: CardItem, choice: Choice, seasons: Season[]): void {
  const episodes = item.type === 'tv' ? airedEpisodes(seasons) : [undefined]
  if (choice === 'yes') toggleFavorite(item)
  if (choice === 'seen') setWatchedAll(item, true, episodes)
  useEvening.setState(({ liked, handled }) => ({
    liked: choice === 'yes' ? [...liked, item] : liked,
    handled: [...handled, cardKey(item)],
    last: { item, choice, episodes }
  }))
}

export function undo(): void {
  const { last } = useEvening.getState()
  if (!last) return
  const { item, choice, episodes } = last
  const { favorites } = useLibrary.getState()
  if (choice === 'yes' && favorites.some((f) => cardKey(f) === cardKey(item))) toggleFavorite(item)
  if (choice === 'seen') setWatchedAll(item, false, episodes)
  useEvening.setState(({ liked, handled }) => ({
    liked: liked.filter((i) => cardKey(i) !== cardKey(item)),
    handled: handled.filter((key) => key !== cardKey(item)),
    last: null
  }))
}

export function startOver(): void {
  if (useEvening.getState().liked.length >= ENOUGH) useEvening.setState({ liked: [], last: null })
}
