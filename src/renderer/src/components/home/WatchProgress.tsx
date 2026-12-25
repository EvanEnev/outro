import { useTranslation } from 'react-i18next'
import type { WatchEntry } from '@renderer/lib/watch'

export default function WatchProgress({ entry }: { entry?: WatchEntry }): React.JSX.Element | null {
  const { t } = useTranslation()
  if (!entry?.duration) return null

  const percent = Math.round((entry.position / entry.duration) * 100)
  return (
    <div
      role="progressbar"
      aria-label={t('details.progress')}
      aria-valuenow={percent}
      className="absolute inset-x-0 bottom-0 h-1 bg-black/60"
    >
      <div
        className="h-full bg-yellow-400 transition-[width] duration-500"
        style={{ width: `${percent}%` }}
      />
    </div>
  )
}
