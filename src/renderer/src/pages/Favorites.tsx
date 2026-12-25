import { useTranslation } from 'react-i18next'
import LibraryGrid from '@renderer/components/home/LibraryGrid'
import { useLibrary } from '@renderer/store/library'

export default function Favorites(): React.JSX.Element {
  const { t } = useTranslation()
  const favorites = useLibrary((s) => s.favorites)

  if (!favorites.length) return <p className="px-12">{t('favorites.empty')}</p>
  return <LibraryGrid title={t('nav.favorites')} items={favorites} />
}
