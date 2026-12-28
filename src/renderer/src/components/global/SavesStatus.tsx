import { useState } from 'react'
import { IconDownload, IconRefresh, IconX } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@renderer/components/ui/button'
import { Progress } from '@renderer/components/ui/progress'
import { cancelSaves, retrySaves, useSaves } from '@renderer/store/saving'

export default function SavesStatus(): React.JSX.Element | null {
  const { t, i18n } = useTranslation()
  const [asking, setAsking] = useState(false)
  const all = useSaves()
  const saves = Object.values(all)
  if (!saves.length) {
    if (asking) setAsking(false)
    return null
  }
  const paused = saves.find(({ stage }) => stage === 'paused')
  const current = saves.find(({ stage }) => stage !== 'queue' && stage !== 'paused') ?? paused
  const label = [t('save.left', { count: saves.length }), current && t(`load.${current.stage}`)]
    .filter(Boolean)
    .join('. ')
  if (asking) {
    return (
      <Button
        autoFocus
        variant="destructive"
        size="sm"
        onBlur={() => setAsking(false)}
        onClick={() => {
          setAsking(false)
          cancelSaves(Object.keys(all))
        }}
      >
        {t('save.cancel-confirm')}
      </Button>
    )
  }
  return (
    <div className="flex shrink-0 items-center gap-1">
      <div
        title={label}
        className="flex items-center gap-2 min-[960px]:max-[1280px]:flex-col min-[960px]:max-[1280px]:gap-1"
      >
        <IconDownload className="size-4.5" />
        <Progress
          value={current ? current.share * 100 : null}
          locale={i18n.language}
          aria-label={label}
          className="w-16 min-[960px]:max-[1280px]:w-7"
        />
      </div>
      {paused ? (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t('error.retry')}
          title={t('error.retry')}
          onClick={retrySaves}
        >
          <IconRefresh />
        </Button>
      ) : null}
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={t('save.cancel')}
        title={t('save.cancel')}
        onClick={() => setAsking(true)}
      >
        <IconX />
      </Button>
    </div>
  )
}
