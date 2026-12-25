import { IconDownload, IconLoader2, IconRefresh } from '@tabler/icons-react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@renderer/components/ui/button'
import { toast } from '@renderer/components/ui/toast'
import i18n from '@renderer/i18n'

export default function UpdateButton(): React.JSX.Element | null {
  const { t } = useTranslation()
  const { data: version } = useQuery({
    queryKey: ['update'],
    queryFn: () => window.api.update.get(),
    staleTime: Infinity
  })
  const { mutate, isPending, isError } = useMutation({
    networkMode: 'always',
    mutationFn: () => window.api.update.install()
  })

  useEffect(() => {
    if (!version) return
    const id = 'update'
    toast.add({
      id,
      title: i18n.t('update.found'),
      description: i18n.t('update.version', { version }),
      timeout: 10_000,
      actionProps: {
        children: i18n.t('update.install'),
        onClick: () => {
          toast.close(id)
          mutate()
        }
      }
    })
  }, [version, mutate])

  if (!version) return null
  const Icon = isPending ? IconLoader2 : isError ? IconRefresh : IconDownload

  return (
    <Button
      size="sm"
      className="rounded-full"
      disabled={isPending}
      title={t(isError ? 'update.failed' : 'update.version', { version })}
      onClick={() => mutate()}
    >
      <Icon className={isPending ? 'animate-spin' : undefined} />
      <span role="status" className="min-[960px]:max-[1280px]:sr-only">
        {t(isPending ? 'update.loading' : isError ? 'error.retry' : 'update.install')}
      </span>
    </Button>
  )
}
