import { IconCheck } from '@tabler/icons-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FieldLabel } from '@renderer/components/ui/field'
import { useSaved } from '@renderer/store/settings'

export default function SettingLabel({
  field,
  children,
  ...props
}: React.ComponentProps<typeof FieldLabel> & { field: string }): React.JSX.Element {
  const { t } = useTranslation()
  const [opened] = useState(() => Date.now())
  const at = useSaved((s) => s[field] ?? 0)

  return (
    <div className="flex items-center justify-between gap-4">
      <FieldLabel className="[&>svg]:text-muted-foreground items-center [&>svg]:size-4" {...props}>
        {children}
      </FieldLabel>
      <span role="status" className="text-muted-foreground text-sm leading-snug">
        {at > opened ? (
          <span key={at} className="animate-saved flex items-center gap-1">
            <IconCheck className="size-4 text-yellow-400" />
            {t('settings.saved')}
          </span>
        ) : null}
      </span>
    </div>
  )
}
