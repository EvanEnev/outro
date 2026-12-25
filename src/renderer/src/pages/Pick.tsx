import { useEffect } from 'react'
import { IconCards, IconMessageQuestion } from '@tabler/icons-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { startOver } from '@renderer/store/pick'

const WAYS = [
  { to: '/pick/cards', key: 'cards', Icon: IconCards },
  { to: '/pick/questions', key: 'questions', Icon: IconMessageQuestion }
] as const

export default function Pick(): React.JSX.Element {
  const { t } = useTranslation()
  useEffect(startOver, [])

  return (
    <div className="flex flex-col gap-8 px-12">
      <h1 className="page-title">{t('pick.title')}</h1>
      <div className="grid grid-cols-2 gap-5">
        {WAYS.map(({ to, key, Icon }) => (
          <Link
            key={to}
            to={to}
            className="bg-card hover:bg-accent focus-visible:ring-foreground flex items-center gap-5 rounded-xl p-6 transition-colors outline-none focus-visible:ring-2"
          >
            <Icon className="size-9 shrink-0" stroke={1.5} />
            <span className="flex flex-col gap-1">
              <span className="section-title">{t(`pick.${key}`)}</span>
              <span className="text-foreground/70">{t(`pick.${key}-hint`)}</span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  )
}
