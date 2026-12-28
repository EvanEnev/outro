import { IconPlayerPlayFilled, IconX } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import Facts from '@renderer/components/details/Facts'
import Logo from '@renderer/components/details/Logo'
import FadeImage from '@renderer/components/global/FadeImage'
import type { CardItem } from '@renderer/components/home/Top'
import { Button } from '@renderer/components/ui/button'
import { useDetails } from '@renderer/hooks/useDetails'
import { watchLabel, whatNext } from '@renderer/lib/watch'
import { useLibrary } from '@renderer/store/library'

const ACTION = 'h-12 px-6 text-base'

/** Playback starts on the page of the title: sources, progress and errors are shown there */
export default function Hero({
  item,
  onRemove
}: {
  item: CardItem
  onRemove?: (item: CardItem) => void
}): React.JSX.Element | null {
  const { t } = useTranslation()
  const { data, isLoadingError } = useDetails(item.type, item.id)
  const history = useLibrary((s) => s.history)
  const page = `/${item.type}/${item.id}`

  if (isLoadingError) return null
  return (
    <section className="relative -mt-24 flex h-[72vh] min-h-120 flex-col items-start justify-end gap-5 px-12 pb-6">
      {data ? (
        <>
          <div className="absolute inset-0 -z-10 overflow-hidden">
            {data.background ? (
              <FadeImage
                src={data.background}
                className="h-full w-full object-cover object-[50%_25%]"
              />
            ) : null}
            <div className="from-background/60 absolute inset-x-0 top-0 h-32 bg-linear-to-b to-transparent" />
            <div className="from-background/85 absolute inset-0 bg-radial-[90%_90%_at_0%_100%] to-transparent" />
            <div className="from-background absolute inset-0 bg-linear-to-t to-transparent to-50%" />
          </div>
          <Logo data={data} />
          <Facts type={item.type} data={data} />
          <div className="mt-2 flex flex-wrap gap-3">
            <Button
              className={ACTION}
              size="lg"
              nativeButton={false}
              render={<Link to={page} state={{ play: true }} />}
            >
              <IconPlayerPlayFilled />
              {watchLabel(t, whatNext(history, item, data.seasons))}
            </Button>
            <Button
              className={ACTION}
              size="lg"
              variant="secondary"
              nativeButton={false}
              render={<Link to={page} />}
            >
              {t('home.details')}
            </Button>
            {onRemove ? (
              <Button
                className="size-12"
                variant="secondary"
                aria-label={t('home.remove', { title: item.title })}
                title={t('home.remove', { title: item.title })}
                onClick={() => onRemove(item)}
              >
                <IconX className="size-5" />
              </Button>
            ) : null}
          </div>
        </>
      ) : null}
    </section>
  )
}
