import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { getTorrent } from '@renderer/api/torrserver'
import LoadBar from '@renderer/components/global/LoadBar'
import { useSettings } from '@renderer/store/settings'

export default function TorrentStatus({
  hash,
  label
}: {
  hash: string
  label: string
}): React.JSX.Element {
  const { t, i18n } = useTranslation()
  const server = useSettings((s) => s.torrServer)
  const { data } = useQuery({
    queryKey: ['torrserver', server, 'status', hash],
    queryFn: () => getTorrent(hash),
    refetchInterval: 1000,
    staleTime: 0,
    retry: false
  })

  const { download_speed: speed = 0, connected_seeders: seeders = 0 } = data ?? {}
  const { preloaded_bytes: loaded = 0, preload_size: total } = data ?? {}
  const megabytes = new Intl.NumberFormat(i18n.language, {
    style: 'unit',
    unit: 'megabyte-per-second',
    maximumFractionDigits: 1
  })
  return (
    <div className="flex w-full max-w-md flex-col gap-2">
      <LoadBar label={label} share={total ? Math.min(1, loaded / total) : undefined} />
      {data ? (
        <p className="text-foreground/85 text-sm tabular-nums">
          {t('torrserver.seeders', { seeders })}, {megabytes.format(speed / 1e6)}
        </p>
      ) : null}
    </div>
  )
}
