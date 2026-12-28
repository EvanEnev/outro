import { ViewTransition } from 'react'
import {
  IconArrowLeft,
  IconBooks,
  IconDeviceTv,
  IconHome,
  IconLayoutCollage,
  IconMovie,
  IconSettings,
  IconTorii,
  IconWifiOff
} from '@tabler/icons-react'
import { useQuery } from '@tanstack/react-query'
import { NavLink, Outlet, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import SavesStatus from '@renderer/components/global/SavesStatus'
import SearchBox from '@renderer/components/global/SearchBox'
import UpdateButton from '@renderer/components/global/UpdateButton'
import { Button } from '@renderer/components/ui/button'
import { useHotkeys } from '@renderer/hooks/useHotkeys'
import { cn } from '@renderer/lib/utils'
import { useKinopoiskVotes } from '@renderer/hooks/useKinopoiskVotes'
import { feedQuery, useFeed } from '@renderer/store/letterboxd'
import { goOnline, useOffline } from '@renderer/store/network'
import { useSettings } from '@renderer/store/settings'

const links = [
  { to: '/', key: 'nav.home', Icon: IconHome },
  { to: '/movies', key: 'nav.movies', Icon: IconMovie },
  { to: '/tv', key: 'nav.tv', Icon: IconDeviceTv },
  { to: '/anime', key: 'nav.anime', Icon: IconTorii },
  { to: '/collections', key: 'nav.collections', Icon: IconLayoutCollage },
  { to: '/library', key: 'nav.library', Icon: IconBooks }
] as const
const OFFLINE: string[] = ['/', '/library']

export default function Layout(): React.JSX.Element {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const navigationType = useNavigationType()
  const { pathname } = useLocation()
  const inSettings = pathname.startsWith('/settings')
  const canGoBack = window.history.state?.idx > 0
  const offline = useOffline()
  const manual = useSettings((s) => s.offline)
  const shown = offline ? links.filter(({ to }) => OFFLINE.includes(to)) : links
  useHotkeys()
  useQuery(feedQuery(useFeed((s) => s.user)))
  useKinopoiskVotes()

  return (
    <>
      <header className="app-header fixed top-0 z-20 flex h-16 w-full items-center gap-2 px-12 lg:gap-4">
        <Button
          size="icon"
          variant="ghost"
          className="-ml-2 rounded-full"
          disabled={!canGoBack}
          aria-label={t('nav.back')}
          title={t('nav.back')}
          onClick={() => navigate(-1)}
        >
          <IconArrowLeft className="size-5" />
        </Button>
        <nav aria-label={t('nav.label')} className="font-heading flex gap-1">
          {shown.map(({ to, key, Icon }) => (
            <NavLink
              key={to}
              to={to}
              end
              title={t(key)}
              className={({ isActive }) =>
                cn(
                  'focus-visible:ring-ring relative flex h-9 items-center gap-1.5 rounded-full px-2 text-[0.9375rem] font-semibold transition-colors outline-none focus-visible:ring-3 min-[1200px]:px-4',
                  isActive ? 'text-foreground' : 'text-foreground/70 hover:text-foreground'
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive ? (
                    <span className="bg-foreground/15 absolute inset-0 rounded-full [view-transition-name:nav-active]" />
                  ) : null}
                  <Icon className="size-4.5 min-[960px]:hidden min-[1400px]:block" />
                  <span className="sr-only min-[960px]:not-sr-only">{t(key)}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        {offline ? (
          <Button
            variant="secondary"
            className="ml-auto rounded-full"
            title={t(manual ? 'error.go-online' : 'error.check')}
            onClick={() => void goOnline()}
          >
            <IconWifiOff />
            {t(manual ? 'nav.offline' : 'nav.no-internet')}
          </Button>
        ) : (
          <SearchBox />
        )}
        <SavesStatus />
        <UpdateButton />
        <NavLink
          to="/settings"
          replace={inSettings}
          aria-label={t('settings.title')}
          title={t('settings.title')}
          className={({ isActive }) =>
            cn(
              'focus-visible:ring-ring flex size-9 shrink-0 items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-3 lg:-ml-2',
              isActive ? 'bg-foreground/15' : 'hover:bg-foreground/10'
            )
          }
        >
          <IconSettings className="size-5" />
        </NavLink>
      </header>

      <main className="pt-24 pb-12">
        <ViewTransition key={inSettings ? 'settings' : pathname} update="none">
          <div className={navigationType === 'POP' ? 'animate-appear' : undefined}>
            <Outlet />
          </div>
        </ViewTransition>
      </main>
    </>
  )
}
