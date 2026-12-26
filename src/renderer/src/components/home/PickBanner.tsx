import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import TmdbImage from '@renderer/components/global/TmdbImage'
import type { CardItem } from '@renderer/components/home/Top'
import { Button } from '@renderer/components/ui/button'
import { cn } from '@renderer/lib/utils'

export default function PickBanner({ items = [] }: { items?: CardItem[] }): React.JSX.Element {
  const { t } = useTranslation()

  return (
    <section className="bg-card mx-12 flex items-center gap-6 rounded-xl px-7 py-5">
      <div className="flex w-32 shrink-0 justify-center" aria-hidden>
        {items.slice(0, 3).map((item, i) => (
          <TmdbImage
            key={item.id}
            src={item.poster ?? undefined}
            alt=""
            className={cn(
              'animate-appear bg-muted -mx-2.5 h-22 w-15 rounded-md object-cover shadow-lg',
              ['-rotate-8', 'z-1', 'rotate-8'][i]
            )}
          />
        ))}
      </div>
      <div className="flex-1">
        <h2 className="section-title">{t('pick.invite')}</h2>
        <p className="text-foreground/70 mt-1">{t('pick.invite-hint')}</p>
      </div>
      <Button className="h-12 px-6 text-base" nativeButton={false} render={<Link to="/pick" />}>
        {t('pick.begin')}
      </Button>
    </section>
  )
}
