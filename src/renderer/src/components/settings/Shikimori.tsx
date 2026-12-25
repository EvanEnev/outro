import { IconCheck, IconLogin2, IconLogout } from '@tabler/icons-react'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import SettingLabel from '@renderer/components/settings/SettingLabel'
import { Button } from '@renderer/components/ui/button'
import { Checkbox } from '@renderer/components/ui/checkbox'
import { Field, FieldContent, FieldDescription } from '@renderer/components/ui/field'
import { Input } from '@renderer/components/ui/input'
import { useMe } from '@renderer/hooks/useShikimori'
import { updateSettings, useSettings } from '@renderer/store/settings'
import { requestSync } from '@renderer/store/shikimoriSync'

export default function Shikimori(): React.JSX.Element {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const shikimoriSync = useSettings((s) => s.shikimoriSync)
  const { data: me } = useMe()
  const [step, setStep] = useState<'start' | 'code' | 'checking' | 'failed'>('start')

  const refresh = (): Promise<void> => queryClient.invalidateQueries({ queryKey: ['shikimori'] })

  if (me) {
    return (
      <>
        <div className="flex items-center justify-between gap-4">
          <span>{t('shikimori.signed-in', { name: me.nickname })}</span>
          <Button
            variant="secondary"
            onClick={async () => {
              await window.api.shikimori.logout()
              setStep('start')
              await refresh()
            }}
          >
            <IconLogout />
            {t('shikimori.sign-out')}
          </Button>
        </div>
        <Field orientation="horizontal">
          <Checkbox
            id="shikimori-sync"
            checked={shikimoriSync}
            onCheckedChange={(checked) => updateSettings({ shikimoriSync: checked })}
          />
          <FieldContent>
            <SettingLabel field="shikimoriSync" htmlFor="shikimori-sync">
              {t('shikimori.sync')}
            </SettingLabel>
            <FieldDescription>{t('shikimori.sync-hint')}</FieldDescription>
          </FieldContent>
        </Field>
      </>
    )
  }

  return (
    <Field>
      <FieldDescription
        role="status"
        className={step === 'failed' ? 'text-destructive' : undefined}
      >
        {t(`shikimori.step-${step}`)}
      </FieldDescription>
      {step === 'start' ? null : (
        <form
          className="flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault()
            const code = String(new FormData(e.currentTarget).get('code'))
            setStep('checking')
            try {
              await window.api.shikimori.code(code)
              await refresh()
              requestSync()
            } catch (error) {
              console.error(error)
              setStep('failed')
            }
          }}
        >
          <Input
            name="code"
            required
            autoFocus
            autoComplete="off"
            spellCheck={false}
            aria-label={t('shikimori.code')}
            placeholder={t('shikimori.code')}
          />
          <Button type="submit" disabled={step === 'checking'}>
            <IconCheck />
            {t('shikimori.confirm')}
          </Button>
        </form>
      )}
      <div className="flex">
        <Button
          variant="secondary"
          onClick={async () => {
            await window.api.shikimori.login()
            setStep('code')
          }}
        >
          <IconLogin2 />
          {t('shikimori.sign-in')}
        </Button>
      </div>
    </Field>
  )
}
