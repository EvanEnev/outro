import { IconUser } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import FadeImage from '@renderer/components/global/FadeImage'
import type { ContentDetails } from '@renderer/pages/Details'

export default function Cast({ cast }: { cast: ContentDetails['cast'] }): React.JSX.Element {
  const { t } = useTranslation()

  return (
    <section className="flex flex-col gap-4 px-12">
      <h2 className="section-title">{t('details.cast')}</h2>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(--spacing(28),1fr))] gap-x-5 gap-y-6 text-sm">
        {cast.map((c) => (
          <li key={c.creditId}>
            <Link
              to={`/person/${c.id}?role=actor`}
              className="group/card flex flex-col gap-0.5 outline-none"
            >
              <span className="group-hover/card:ring-foreground group-focus-visible/card:ring-foreground bg-muted relative mb-2 block aspect-square overflow-hidden rounded-full ring-2 ring-transparent transition-shadow">
                {c.photo ? (
                  <FadeImage src={c.photo} className="size-full object-cover" />
                ) : (
                  <IconUser className="text-muted-foreground absolute inset-0 m-auto size-8" />
                )}
              </span>
              <span className="text-center font-medium">{c.name}</span>
              <span className="text-foreground/70 text-center">{c.character}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
