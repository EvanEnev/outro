import {
  IconAdjustments,
  IconBrandLetterboxd,
  IconMagnet,
  IconPlayerPlay,
  IconTorii,
  IconTransfer
} from '@tabler/icons-react'
import { ViewTransition } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink, useParams } from 'react-router-dom'
import Data from '@renderer/components/settings/Data'
import General from '@renderer/components/settings/General'
import Letterboxd from '@renderer/components/settings/Letterboxd'
import Player from '@renderer/components/settings/Player'
import Shikimori from '@renderer/components/settings/Shikimori'
import Torrents from '@renderer/components/settings/Torrents'
import { FieldGroup } from '@renderer/components/ui/field'
import { cn } from '@renderer/lib/utils'

const sections = {
  general: { Section: General, Icon: IconAdjustments },
  player: { Section: Player, Icon: IconPlayerPlay },
  torrents: { Section: Torrents, Icon: IconMagnet },
  shikimori: { Section: Shikimori, Icon: IconTorii },
  letterboxd: { Section: Letterboxd, Icon: IconBrandLetterboxd },
  data: { Section: Data, Icon: IconTransfer }
}
const names = Object.keys(sections) as (keyof typeof sections)[]

export default function Settings(): React.JSX.Element {
  const { t } = useTranslation()
  const { section } = useParams()
  const current = names.find((name) => name === section) ?? 'general'
  const { Section } = sections[current]

  return (
    <div className="px-12">
      <h1 className="page-title">{t('settings.title')}</h1>
      <div className="mt-6 flex gap-12">
        <nav
          aria-label={t('settings.sections.label')}
          className="sticky top-24 -ml-4 flex w-48 shrink-0 flex-col gap-1 self-start"
        >
          {names.map((name) => {
            const { Icon } = sections[name]
            return (
              <NavLink
                key={name}
                to={`/settings/${name}`}
                replace
                aria-current={name === current ? 'page' : undefined}
                className={cn(
                  'focus-visible:ring-ring relative flex h-10 items-center gap-2.5 rounded-lg px-4 text-[0.9375rem] font-medium transition-colors outline-none focus-visible:ring-3',
                  name === current ? 'text-foreground' : 'text-foreground/70 hover:text-foreground'
                )}
              >
                {name === current ? (
                  <span className="bg-foreground/15 absolute inset-0 rounded-lg [view-transition-name:section-active]" />
                ) : null}
                <Icon className="size-5" />
                {t(`settings.sections.${name}`)}
              </NavLink>
            )
          })}
        </nav>
        <ViewTransition key={current}>
          <section
            aria-label={t(`settings.sections.${current}`)}
            className="max-w-xl min-w-0 flex-1 pt-2 text-pretty"
          >
            <FieldGroup className="gap-12">
              <Section />
            </FieldGroup>
          </section>
        </ViewTransition>
      </div>
    </div>
  )
}
