import { IconNetwork, IconRefresh, IconWifi } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Button } from '@renderer/components/ui/button'
import { goOnline, useOffline } from '@renderer/store/network'
import { useSettings } from '@renderer/store/settings'

export default function LoadError({ onRetry }: { onRetry: () => unknown }): React.JSX.Element {
  const { t } = useTranslation()
  const offline = useOffline()
  const manual = useSettings((s) => s.offline)

  if (offline) {
    return (
      <div role="status" className="flex flex-col items-start gap-3 px-12">
        <p>{t(manual ? 'error.offline' : 'error.no-internet')}</p>
        <Button variant="secondary" onClick={() => void goOnline()}>
          <IconWifi />
          {t(manual ? 'error.go-online' : 'error.check')}
        </Button>
      </div>
    )
  }

  return (
    <div role="alert" className="flex flex-col items-start gap-3 px-12">
      <p>{t('error.load')}</p>
      <div className="flex gap-2">
        <Button variant="secondary" onClick={() => onRetry()}>
          <IconRefresh />
          {t('error.retry')}
        </Button>
        <Button variant="ghost" nativeButton={false} render={<Link to="/settings/general" />}>
          <IconNetwork />
          {t('error.mirror')}
        </Button>
      </div>
    </div>
  )
}
