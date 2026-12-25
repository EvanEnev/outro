import { useTranslation } from 'react-i18next'
import Top from '@renderer/components/home/Top'
import { useLibrary } from '@renderer/store/library'

export default function Favorites(): React.JSX.Element {
  const { t } = useTranslation()
  const favorites = useLibrary((s) => s.favorites)

  if (!favorites.length) return <p className="px-12">{t('favorites.empty')}</p>
  return <Top grid title={t('nav.favorites')} query={{ data: favorites }} />
}
