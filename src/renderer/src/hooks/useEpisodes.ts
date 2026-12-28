import { useQuery, type FetchQueryOptions, type UseQueryResult } from '@tanstack/react-query'
import { getEpisodes } from '@renderer/api/details'
import { cardKey, type Season } from '@renderer/lib/watch'
import { Episode } from '@renderer/pages/Details'
import { orKept, useDownloads } from '@renderer/store/downloads'
import { useSettings } from '@renderer/store/settings'
import type { Config } from '../../../shared/config'

export const keptEpisodes = (tvId: number, { number }: Season): string =>
  `${cardKey({ type: 'tv', id: tvId })}-s${number}`

export const episodesQuery = (
  tvId: number,
  season: Season,
  contentLanguage: Config['contentLanguage']
): FetchQueryOptions<Episode[]> => ({
  queryKey: ['episodes', contentLanguage, tvId, season.source, season.episodes],
  queryFn: () =>
    orKept(
      getEpisodes(tvId, season, contentLanguage),
      () => useDownloads.getState().episodes[keptEpisodes(tvId, season)]
    ),
  staleTime: 60 * 60 * 1000
})

export const useEpisodes = (tvId: number, season: Season): UseQueryResult<Episode[], Error> => {
  const contentLanguage = useSettings((s) => s.contentLanguage)
  return useQuery(episodesQuery(tvId, season, contentLanguage))
}
