import { useTranslation } from 'react-i18next'
import SwitchField from '@renderer/components/settings/SwitchField'

const PARTS = ['Watched', 'Ratings', 'Planned'] as const

export default function SyncParts({
  service
}: {
  service: 'shikimori' | 'myshows' | 'letterboxd'
}): React.JSX.Element {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col gap-5">
      {PARTS.map((part) => (
        <SwitchField
          key={part}
          field={`${service}${part}`}
          label={t(`sync.${part}`)}
          hint={t(`${service}.${part}`)}
        />
      ))}
    </div>
  )
}
