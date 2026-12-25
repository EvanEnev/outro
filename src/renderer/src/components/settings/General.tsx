import { IconLanguage, IconNetwork, IconWorld } from '@tabler/icons-react'
import { useQueryClient } from '@tanstack/react-query'
import { Trans, useTranslation } from 'react-i18next'
import SavedInput from '@renderer/components/settings/SavedInput'
import SettingLabel from '@renderer/components/settings/SettingLabel'
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList
} from '@renderer/components/ui/combobox'
import { Field, FieldDescription } from '@renderer/components/ui/field'
import { updateSettings, useSettings } from '@renderer/store/settings'
import { version } from '../../../../../package.json'
import { ANIME_IDS_URL } from '../../../../shared/anime'
import type { Config } from '../../../../shared/config'
import languages from '../../../../shared/language-names.json'
import { RELEASES_URL } from '../../../../shared/updates'

const isMac = window.electron.process.platform === 'darwin'

const languagesMap = {
  'ru-RU': 'Русский',
  'en-US': 'English'
}

function LanguageField({
  id,
  field,
  icon,
  label,
  hint,
  names,
  value,
  onChange
}: {
  id: string
  field: keyof Config
  icon: React.ReactNode
  label: string
  hint?: string
  names: Record<string, string>
  value: string
  onChange: (code: string) => void
}): React.JSX.Element {
  const { t } = useTranslation()

  return (
    <Field>
      <SettingLabel field={field} htmlFor={id}>
        {icon}
        {label}
      </SettingLabel>
      <Combobox
        items={Object.values(names)}
        defaultValue={names[value]}
        onValueChange={(name) => {
          const code = Object.keys(names).find((k) => names[k] === name)
          if (code) onChange(code)
        }}
      >
        <ComboboxInput id={id} placeholder={t('settings.search')} />
        <ComboboxContent>
          <ComboboxEmpty>{t('settings.items.not-found')}</ComboboxEmpty>
          <ComboboxList>
            {(item) => (
              <ComboboxItem key={item} value={item}>
                {item}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      {hint && <FieldDescription>{hint}</FieldDescription>}
    </Field>
  )
}

export default function General(): React.JSX.Element {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { language, contentLanguage, proxy, proxyLogin, proxyPassword } = useSettings()

  const saveProxy = async (patch: Partial<Config>): Promise<void> => {
    await updateSettings(patch)
    await queryClient.invalidateQueries()
  }

  return (
    <>
      <LanguageField
        id="language"
        field="language"
        icon={<IconLanguage />}
        label={t('settings.items.language')}
        names={languagesMap}
        value={language}
        onChange={(code) => updateSettings({ language: code as Config['language'] })}
      />
      <LanguageField
        id="content-language"
        field="contentLanguage"
        icon={<IconWorld />}
        label={t('settings.items.content-language')}
        hint={t('settings.content-language-hint')}
        names={languages}
        value={contentLanguage}
        onChange={(code) => updateSettings({ contentLanguage: code as Config['contentLanguage'] })}
      />
      <Field>
        <SettingLabel field="proxy" htmlFor="proxy">
          <IconNetwork />
          {t('settings.proxy')}
        </SettingLabel>
        <SavedInput
          id="proxy"
          type="url"
          value={proxy}
          pattern="(https?|socks[45])://[^\s:@\/]+:\d+/?"
          placeholder="socks5://127.0.0.1:1080"
          rule={t('settings.proxy-rule')}
          onSave={(url) => {
            const sameHost = url && proxy && new URL(url).hostname === new URL(proxy).hostname
            void saveProxy({ proxy: url, ...(!sameHost && { proxyLogin: '', proxyPassword: '' }) })
          }}
        />
        <FieldDescription>{t('settings.proxy-hint')}</FieldDescription>
      </Field>
      {/^https?:/.test(proxy) ? (
        <div className="grid grid-cols-2 gap-4">
          <Field>
            <SettingLabel field="proxyLogin" htmlFor="proxy-login">
              {t('settings.login')}
            </SettingLabel>
            <SavedInput
              key={proxyLogin}
              id="proxy-login"
              value={proxyLogin}
              onSave={(login) => void saveProxy({ proxyLogin: login })}
            />
          </Field>
          <Field>
            <SettingLabel field="proxyPassword" htmlFor="proxy-password">
              {t('settings.password')}
            </SettingLabel>
            <SavedInput
              key={proxyPassword}
              id="proxy-password"
              type="password"
              value={proxyPassword}
              onSave={(password) => void saveProxy({ proxyPassword: password })}
            />
          </Field>
        </div>
      ) : null}
      <FieldDescription>
        <Trans
          i18nKey="settings.sources"
          components={{ a: <a href={ANIME_IDS_URL} target="_blank" rel="noreferrer" /> }}
        />
      </FieldDescription>
      <FieldDescription>
        Outro {version}.{' '}
        <Trans
          i18nKey={isMac ? 'settings.updates-mac' : 'settings.updates'}
          components={{ a: <a href={RELEASES_URL} target="_blank" rel="noreferrer" /> }}
        />
      </FieldDescription>
    </>
  )
}
