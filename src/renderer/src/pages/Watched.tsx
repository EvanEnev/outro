import { useTranslation } from 'react-i18next'
import LibraryGrid from '@renderer/components/home/LibraryGrid'
import { useFinished } from '@renderer/hooks/useFinished'
import { cardKey, watchedTitles } from '@renderer/lib/watch'
import { useLibrary } from '@renderer/store/library'

export default function Watched(): React.JSX.Element {
  const { t } = useTranslation()
  const history = useLibrary((s) => s.history)
  const titles = watchedTitles(history, useFinished())
  if (!titles.length) return <p className="px-12">{t('watched.empty')}</p>

  const years = new Map(titles.map(({ item }) => [cardKey(item), item.subtitle]))
  return (
    <LibraryGrid
      title={t('nav.watched')}
      items={titles.map(({ item, episodes }) => ({
        ...item,
        subtitle: episodes ? t('watched.episodes', { count: episodes }) : item.subtitle
      }))}
      year={(item) => years.get(cardKey(item))}
      marks={false}
    />
  )
}
