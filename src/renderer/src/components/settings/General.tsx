import { IconLanguage, IconWorld } from '@tabler/icons-react'
import { useQueryClient } from '@tanstack/react-query'
import { Trans, useTranslation } from 'react-i18next'
import SavedInput from '@renderer/components/settings/SavedInput'
import SettingLabel from '@renderer/components/settings/SettingLabel'
import SwitchField from '@renderer/components/settings/SwitchField'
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

function MirrorField({ kind }: { kind: 'Api' | 'Images' }): React.JSX.Element {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const enabled = useSettings((s) => s[`tmdb${kind}Mirror`])
  const url = useSettings((s) => s[`tmdb${kind}Url`])
  const reload = (): void => void queryClient.invalidateQueries()

  return (
    <>
      <SwitchField
        field={`tmdb${kind}Mirror`}
        label={t(`settings.mirror-${kind}`)}
        hint={t(`settings.mirror-${kind}-hint`)}
        onSaved={reload}
      />
      {enabled ? (
        <Field>
          <SettingLabel field={`tmdb${kind}Url`} htmlFor={`mirror-${kind}`}>
            {t('settings.address')}
          </SettingLabel>
          <SavedInput
            id={`mirror-${kind}`}
            type="url"
            required
            pattern="https?://.+"
            value={url}
            rule={t('settings.mirror-rule')}
            onSave={(next) => void updateSettings({ [`tmdb${kind}Url`]: next }).then(reload)}
          />
        </Field>
      ) : null}
    </>
  )
}

export default function General(): React.JSX.Element {
  const { t } = useTranslation()
  const { language, contentLanguage } = useSettings()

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
      <SwitchField
        field="offline"
        label={t('settings.offline')}
        hint={t('settings.offline-hint')}
      />
      <MirrorField kind="Api" />
      <MirrorField kind="Images" />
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
