import { IconX } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import type { CardItem } from '@renderer/components/home/Top'
import { Button } from '@renderer/components/ui/button'
import { forget } from '@renderer/store/library'

/** The button over a card that takes the title out of continue watching */
export default function Forget({ item }: { item: CardItem }): React.JSX.Element {
  const { t } = useTranslation()
  return (
    <Button
      size="icon-sm"
      variant="secondary"
      className="absolute top-2 right-2 rounded-full"
      aria-label={t('home.remove', { title: item.title })}
      onClick={() => forget(item)}
    >
      <IconX />
    </Button>
  )
}
