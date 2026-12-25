import { IconRefresh } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@renderer/components/ui/button'

export default function LoadError({ onRetry }: { onRetry: () => unknown }): React.JSX.Element {
  const { t } = useTranslation()

  return (
    <div role="alert" className="flex flex-col items-start gap-3 px-12">
      <p>{t('error.load')}</p>
      <Button variant="secondary" onClick={() => onRetry()}>
        <IconRefresh />
        {t('error.retry')}
      </Button>
    </div>
  )
}
