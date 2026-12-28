import { useState } from 'react'
import { IconTrash } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@renderer/components/ui/button'
import { toast } from '@renderer/components/ui/toast'
import { useSize } from '@renderer/hooks/useSize'
import { cn } from '@renderer/lib/utils'
import { totalSize, type Download } from '@renderer/lib/watch'
import { removeDownloads } from '@renderer/store/downloads'

/** Deletes files from the disk after a second click; without a label it is an icon */
export default function DeleteDownloads({
  downloads,
  label,
  className
}: {
  downloads: Download[]
  label?: string
  className?: string
}): React.JSX.Element {
  const { t } = useTranslation()
  const size = useSize()
  const [asking, setAsking] = useState(false)

  const remove = async (): Promise<void> => {
    setAsking(false)
    const removed = await removeDownloads(downloads).catch((e) => console.error(e))
    if (!removed) toast.add({ type: 'error', title: t('downloads.delete-failed'), timeout: 0 })
  }

  if (asking) {
    return (
      <Button
        autoFocus
        variant="destructive"
        size="sm"
        className={cn(className, 'opacity-100')}
        onBlur={() => setAsking(false)}
        onClick={() => void remove()}
      >
        {t('downloads.delete-confirm', { size: size(totalSize(downloads)) })}
      </Button>
    )
  }
  return (
    <Button
      variant={label ? 'secondary' : 'ghost'}
      size={label ? 'default' : 'icon-sm'}
      className={className}
      aria-label={label ?? t('downloads.delete')}
      title={label ?? t('downloads.delete')}
      onClick={() => setAsking(true)}
    >
      <IconTrash />
      {label}
    </Button>
  )
}
