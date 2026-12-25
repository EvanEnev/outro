import { useQuery, UseQueryResult } from '@tanstack/react-query'
import { getPerson, type Person } from '@renderer/api/person'
import { useSettings } from '@renderer/store/settings'

export const usePerson = (id: number): UseQueryResult<Person, Error> => {
  const contentLanguage = useSettings((s) => s.contentLanguage)
  return useQuery({
    queryKey: ['person', contentLanguage, id],
    queryFn: () => getPerson(id, contentLanguage),
    staleTime: 60 * 60 * 1000
  })
}
