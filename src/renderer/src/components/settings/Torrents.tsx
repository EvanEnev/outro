import { IconSearch, IconServer2 } from '@tabler/icons-react'
import { useQuery, useQueryClient, type FetchQueryOptions } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { checkServer, type ServerCheck } from '@renderer/api/torrserver'
import SavedInput from '@renderer/components/settings/SavedInput'
import SettingLabel from '@renderer/components/settings/SettingLabel'
import { Button } from '@renderer/components/ui/button'
import { Field, FieldDescription, FieldLegend, FieldSet } from '@renderer/components/ui/field'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@renderer/components/ui/select'
import { serverAddress } from '@renderer/lib/torrents'
import { updateSettings, useSettings } from '@renderer/store/settings'
import type { Config } from '../../../../shared/config'

const parsers = [
  { value: 'jackett', label: 'Jackett, JacRed' },
  { value: 'prowlarr', label: 'Prowlarr' }
] as const

const checkQuery = (server: string): FetchQueryOptions<ServerCheck> => ({
  queryKey: ['torrserver', server, 'check'],
  queryFn: checkServer,
  staleTime: 0
})

function Server(): React.JSX.Element {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { torrServer, torrServerLogin, torrServerPassword } = useSettings()
  const { data: check, isFetching } = useQuery(checkQuery(torrServer))
  const problem = isFetching ? undefined : check?.problem
  const denied = problem === 'password' && torrServerLogin && torrServerPassword

  const save = async (text: string): Promise<void> => {
    const address = serverAddress(text)!
    const sameHost = new URL(address).hostname === new URL(torrServer).hostname
    await updateSettings({
      torrServer: address,
      ...(!sameHost && { torrServerLogin: '', torrServerPassword: '' })
    })
    if (text.includes('://') || useSettings.getState().torrServerLogin) return
    const found = await queryClient.fetchQuery(checkQuery(address))
    if (found.address && useSettings.getState().torrServer === address) {
      await updateSettings({ torrServer: found.address })
    }
  }

  const saveAccess = async (access: Partial<Config>): Promise<void> => {
    await updateSettings(access)
    await queryClient.invalidateQueries({ queryKey: ['torrserver'] })
  }

  return (
    <FieldSet>
      <FieldLegend>
        <IconServer2 />
        TorrServer
      </FieldLegend>
      <FieldDescription>{t('settings.torrserver-hint')}</FieldDescription>
      <Field>
        <SettingLabel field="torrServer" htmlFor="torrserver">
          {t('settings.address')}
        </SettingLabel>
        <SavedInput
          key={torrServer}
          id="torrserver"
          required
          value={torrServer}
          rule={t('settings.address-rule')}
          onInput={(e) => {
            const input = e.currentTarget
            input.setCustomValidity(serverAddress(input.value.trim()) ? '' : 'address')
          }}
          onSave={(text) => void save(text)}
        />
        <FieldDescription role="status" className={problem ? 'text-destructive' : undefined}>
          {check?.version
            ? t('settings.torrserver-ok', { version: check.version })
            : denied
              ? t('settings.torrserver-denied')
              : problem === 'moved'
                ? t(`settings.torrserver-only-${check?.address?.split(':')[0]}`)
                : t(`settings.torrserver-${problem ?? 'check'}`)}
        </FieldDescription>
        {problem === 'moved' ? (
          <div className="flex">
            <Button
              variant="secondary"
              onClick={() => updateSettings({ torrServer: check!.address! })}
            >
              {t('settings.torrserver-replace', { address: check?.address })}
            </Button>
          </div>
        ) : null}
      </Field>
      {torrServerLogin || torrServerPassword || check?.problem === 'password' ? (
        <div className="grid grid-cols-2 gap-4">
          <Field>
            <SettingLabel field="torrServerLogin" htmlFor="torrserver-login">
              {t('settings.login')}
            </SettingLabel>
            <SavedInput
              id="torrserver-login"
              value={torrServerLogin}
              onSave={(login) => void saveAccess({ torrServerLogin: login })}
            />
          </Field>
          <Field>
            <SettingLabel field="torrServerPassword" htmlFor="torrserver-password">
              {t('settings.password')}
            </SettingLabel>
            <SavedInput
              id="torrserver-password"
              type="password"
              value={torrServerPassword}
              onSave={(password) => void saveAccess({ torrServerPassword: password })}
            />
          </Field>
        </div>
      ) : null}
    </FieldSet>
  )
}

export default function Torrents(): React.JSX.Element {
  const { t } = useTranslation()
  const { parserType, parserUrl, parserKey } = useSettings()

  return (
    <>
      <Server />
      <FieldSet>
        <FieldLegend>
          <IconSearch />
          {t('settings.parser')}
        </FieldLegend>
        <FieldDescription>{t('settings.parser-hint')}</FieldDescription>
        <Field>
          <SettingLabel field="parserType" htmlFor="parser-type">
            {t('settings.parser-type')}
          </SettingLabel>
          <Select
            items={parsers}
            value={parserType}
            onValueChange={(value) => value && updateSettings({ parserType: value })}
          >
            <SelectTrigger id="parser-type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              {parsers.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <SettingLabel field="parserUrl" htmlFor="parser-url">
            {t('settings.address')}
          </SettingLabel>
          <SavedInput
            id="parser-url"
            type="url"
            pattern="https?://.+"
            value={parserUrl}
            rule={t('settings.address-rule')}
            placeholder={
              parserType === 'prowlarr' ? 'http://127.0.0.1:9696' : 'http://127.0.0.1:9117'
            }
            onSave={(url) => updateSettings({ parserUrl: url })}
          />
        </Field>
        <Field>
          <SettingLabel field="parserKey" htmlFor="parser-key">
            {t('settings.parser-key')}
          </SettingLabel>
          <SavedInput
            id="parser-key"
            type="password"
            value={parserKey}
            onSave={(key) => updateSettings({ parserKey: key })}
          />
        </Field>
      </FieldSet>
    </>
  )
}
