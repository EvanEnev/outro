import { useEffect } from 'react'
import { IconCards, IconMessageQuestion } from '@tabler/icons-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { imageUrl } from '@renderer/api/images'
import FadeImage from '@renderer/components/global/FadeImage'
import { COLLECTIONS, type Collection } from '@renderer/lib/pick'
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
      <section className="flex flex-col gap-4">
        <h2 className="section-title">{t('pick.collections')}</h2>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(--spacing(52),1fr))] gap-5">
          {(Object.keys(COLLECTIONS) as Collection[]).map((name) => (
            <Link
              key={name}
              to={`/pick/cards?collection=${name}`}
              className="group/card focus-visible:ring-foreground bg-card relative aspect-2/1 overflow-hidden rounded-lg ring-2 ring-transparent transition-shadow outline-none"
            >
              <FadeImage
                src={imageUrl(COLLECTIONS[name].image, 'w780')!}
                className="size-full object-cover brightness-60 transition-[opacity,filter] group-hover/card:brightness-90"
              />
              <span className="font-heading absolute inset-x-4 bottom-3 text-lg leading-tight font-semibold text-balance text-shadow-lg/60">
                {t(`pick.collection.${name}`)}
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
