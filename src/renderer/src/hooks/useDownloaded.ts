import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { Download } from '@renderer/lib/watch'
import { useDownloads } from '@renderer/store/downloads'

/** Downloads whose files are still on the disk */
export function useDownloaded(): Download[] {
  const downloads = Object.values(useDownloads((s) => s.files))
  const paths = downloads.map((d) => d.file)
  const { data: existing = [] } = useQuery({
    queryKey: ['downloads', paths],
    queryFn: () => window.api.files.existing(paths),
    enabled: paths.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 0
  })
  return downloads.filter((d) => existing.includes(d.file))
}
