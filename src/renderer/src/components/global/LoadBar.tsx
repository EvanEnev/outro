import { useTranslation } from 'react-i18next'
import { Progress, ProgressLabel, ProgressValue } from '@renderer/components/ui/progress'
import { cn } from '@renderer/lib/utils'

/** Without a share the bar only shows that the work goes on */
export default function LoadBar({
  label,
  share,
  className
}: {
  label: string
  share?: number
  className?: string
}): React.JSX.Element {
  const { i18n } = useTranslation()
  return (
    <Progress
      value={share === undefined ? null : share * 100}
      locale={i18n.language}
      className={cn('gap-x-3 gap-y-2', className)}
    >
      <ProgressLabel role="status">{label}</ProgressLabel>
      {share === undefined ? null : <ProgressValue />}
    </Progress>
  )
}
