import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

export default function NotFound(): React.JSX.Element {
  const { t } = useTranslation()

  return (
    <div className="flex flex-col items-start gap-3 px-12">
      <p>{t('not-found')}</p>
      <Link to="/" className="underline">
        {t('nav.home')}
      </Link>
    </div>
  )
}
