import type { UseQueryOptions } from '@tanstack/react-query'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { findByKinopoisk, getVotes } from '@renderer/api/kinopoisk'
import { entryKey, isWatched } from '@renderer/lib/watch'
import { files } from '@renderer/store/files'
import { addRating, addWatched, useLibrary } from '@renderer/store/library'
import type { Config } from '../../../shared/config'

type Account = Pick<
  Config,
  'kinopoiskUser' | 'kinopoiskKey' | 'kinopoiskWatched' | 'kinopoiskRatings'
>

/** Votes already taken; `from` changes with the account and the settings, then all are taken anew */
const useVotes = create<{ from: string; votes: Record<string, number> }>()(
  persist(() => ({ from: '', votes: {} }), {
    name: 'kinopoisk',
    storage: createJSONStorage(() => files)
  })
)

async function takeVotes(account: Account): Promise<number | null> {
  const { kinopoiskUser: user, kinopoiskWatched, kinopoiskRatings } = account
  const votes = await getVotes(user, account.kinopoiskKey)
  if (!votes) return null
  const from = [user, kinopoiskWatched, kinopoiskRatings].join()
  const taken = useVotes.getState().from === from ? useVotes.getState().votes : {}
  const fresh = Object.keys(votes).filter((id) => votes[id] !== taken[id])
  const cards = await findByKinopoisk(fresh)
  for (const [id, item] of cards) {
    if (kinopoiskRatings) addRating(item, votes[id], taken[id])
    const entry = useLibrary.getState().history[entryKey(item)]
    if (kinopoiskWatched && item.type === 'movie' && !(entry && isWatched(entry))) {
      addWatched(item, [], 0)
    }
  }
  const missing = fresh.filter((id) => !cards.has(id))
  if (missing.length) console.warn('Кинопоиск: не нашлись', missing)
  useVotes.setState({ from, votes })
  return Object.keys(votes).length
}

const DAY = 24 * 60 * 60 * 1000

export const votesQuery = (account: Account): UseQueryOptions<number | null> => ({
  queryKey: ['kinopoisk', 'votes', account],
  queryFn: () => takeVotes(account),
  enabled:
    account.kinopoiskUser !== '' &&
    account.kinopoiskKey !== '' &&
    (account.kinopoiskWatched || account.kinopoiskRatings),
  retry: false,
  staleTime: DAY,
  refetchInterval: ({ state }) => (state.data === null ? 60_000 : DAY)
})
