import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Top from '@renderer/components/home/Top'
import { watchedTitles } from '@renderer/lib/watch'
import { useLibrary } from '@renderer/store/library'
import { useSync } from '@renderer/store/shikimoriSync'

const PAGE = 60
let reached = PAGE

export default function Watched(): React.JSX.Element {
  const { t } = useTranslation()
  const history = useLibrary((s) => s.history)
  const finished = useSync((s) => s.finished)
  const [shown, setShown] = useState(reached)

  const elsewhere = Object.values(finished).filter((f) => f !== null)
  const titles = watchedTitles(history, elsewhere)
  if (!titles.length) return <p className="px-12">{t('watched.empty')}</p>

  const items = titles.slice(0, shown).map(({ item, episodes }) => ({
    ...item,
    subtitle: episodes ? t('watched.episodes', { count: episodes }) : item.subtitle
  }))
  return (
    <Top
      grid
      title={t('nav.watched')}
      query={{
        data: items,
        hasNextPage: titles.length > shown,
        fetchNextPage: () => {
          reached = shown + PAGE
          setShown(reached)
        }
      }}
    />
  )
}
