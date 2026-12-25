import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { getTorrent } from '@renderer/api/torrserver'
import { useSettings } from '@renderer/store/settings'

export default function TorrentStatus({ hash }: { hash: string }): React.JSX.Element | null {
  const { t, i18n } = useTranslation()
  const server = useSettings((s) => s.torrServer)
  const { data } = useQuery({
    queryKey: ['torrserver', server, 'status', hash],
    queryFn: () => getTorrent(hash),
    refetchInterval: 1000,
    staleTime: 0,
    retry: false
  })
  if (!data) return null

  const { download_speed: speed = 0, connected_seeders: seeders = 0 } = data
  const { preloaded_bytes: loaded = 0, preload_size: total } = data
  const megabytes = new Intl.NumberFormat(i18n.language, {
    style: 'unit',
    unit: 'megabyte-per-second',
    maximumFractionDigits: 1
  })
  const percent = total ? Math.min(100, Math.round((loaded / total) * 100)) : null
  return (
    <p className="text-foreground/85 tabular-nums">
      {[
        t('torrserver.seeders', { seeders }),
        megabytes.format(speed / 1e6),
        percent !== null && t('torrserver.loaded', { percent })
      ]
        .filter(Boolean)
        .join(', ')}
    </p>
  )
}
