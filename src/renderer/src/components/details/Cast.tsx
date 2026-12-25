import { useTranslation } from 'react-i18next'
import People from '@renderer/components/global/People'
import type { ContentDetails } from '@renderer/pages/Details'

export default function Cast({ cast }: { cast: ContentDetails['cast'] }): React.JSX.Element {
  const { t } = useTranslation()

  return (
    <People
      title={t('details.cast')}
      people={cast.map(({ creditId, id, name, character, photo }) => ({
        key: creditId,
        to: `/person/${id}?role=actor`,
        name,
        note: character,
        photo
      }))}
    />
  )
}
