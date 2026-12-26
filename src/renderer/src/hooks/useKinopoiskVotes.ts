import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { useShallow } from 'zustand/react/shallow'
import { votesQuery } from '@renderer/store/kinopoisk'
import { useSettings } from '@renderer/store/settings'

export function useKinopoiskVotes(): UseQueryResult<number | null> {
  const account = useSettings(
    useShallow(({ kinopoiskUser, kinopoiskKey, kinopoiskWatched, kinopoiskRatings }) => ({
      kinopoiskUser,
      kinopoiskKey,
      kinopoiskWatched,
      kinopoiskRatings
    }))
  )
  return useQuery(votesQuery(account))
}
