import { IconFileText } from '@tabler/icons-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

export default function PlayerLog(): React.JSX.Element {
  const { t } = useTranslation()
  const [log, setLog] = useState('')

  return (
    <details
      className="w-full text-sm"
      onToggle={async (e) => {
        if (e.currentTarget.open) setLog(await window.api.player.log())
      }}
    >
      <summary className="text-foreground/70 hover:text-foreground w-fit cursor-pointer">
        <IconFileText className="mr-1.5 inline size-4 align-text-bottom" />
        {t('player.log')}
      </summary>
      <pre className="bg-muted mt-2 max-h-60 overflow-y-auto rounded-md p-3 text-xs break-all whitespace-pre-wrap select-text">
        {log || t('player.log-empty')}
      </pre>
    </details>
  )
}
