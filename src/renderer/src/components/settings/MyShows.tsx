import { IconLogin2, IconLogout } from '@tabler/icons-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import SyncParts from '@renderer/components/settings/SyncParts'
import { Button } from '@renderer/components/ui/button'
import { Field, FieldDescription, FieldLabel } from '@renderer/components/ui/field'
import { Input } from '@renderer/components/ui/input'
import { useMyShows } from '@renderer/store/myshows'
import { signInMyShows } from '@renderer/store/myshowsSync'

export default function MyShows(): React.JSX.Element {
  const { t } = useTranslation()
  const { login, token, dirty } = useMyShows()
  const [step, setStep] = useState<'start' | 'checking' | 'denied' | 'failed'>('start')
  const left = Object.keys(dirty).length

  if (token) {
    return (
      <>
        <div className="flex items-center justify-between gap-4">
          <span>{t('shikimori.signed-in', { name: login })}</span>
          <Button variant="secondary" onClick={() => useMyShows.setState({ token: '' })}>
            <IconLogout />
            {t('shikimori.sign-out')}
          </Button>
        </div>
        <SyncParts service="myshows" />
        <FieldDescription role="status">
          {left ? t('myshows.left', { count: left }) : null}
        </FieldDescription>
      </>
    )
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault()
        const form = new FormData(e.currentTarget)
        setStep('checking')
        try {
          const done = await signInMyShows(
            String(form.get('login')).trim(),
            String(form.get('password'))
          )
          setStep(done ? 'start' : 'denied')
        } catch (error) {
          console.error(error)
          setStep('failed')
        }
      }}
    >
      <FieldDescription
        role="status"
        className={step === 'denied' || step === 'failed' ? 'text-destructive' : undefined}
      >
        {t(`myshows.step-${step}`)}
      </FieldDescription>
      <div className="grid grid-cols-2 gap-4">
        <Field>
          <FieldLabel htmlFor="myshows-login">{t('settings.login')}</FieldLabel>
          <Input
            id="myshows-login"
            name="login"
            required
            autoComplete="off"
            spellCheck={false}
            defaultValue={login}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="myshows-password">{t('settings.password')}</FieldLabel>
          <Input id="myshows-password" name="password" type="password" required />
        </Field>
      </div>
      <div className="flex">
        <Button type="submit" variant="secondary" disabled={step === 'checking'}>
          <IconLogin2 />
          {t('shikimori.sign-in')}
        </Button>
      </div>
    </form>
  )
}
