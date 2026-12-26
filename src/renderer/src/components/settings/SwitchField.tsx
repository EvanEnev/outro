import SettingLabel from '@renderer/components/settings/SettingLabel'
import { Field, FieldContent, FieldDescription } from '@renderer/components/ui/field'
import { Switch } from '@renderer/components/ui/switch'
import { updateSettings, useSettings } from '@renderer/store/settings'
import type { Config } from '../../../../shared/config'

type Toggle = { [K in keyof Config]: Config[K] extends boolean ? K : never }[keyof Config]

export default function SwitchField({
  field,
  label,
  hint,
  onSaved
}: {
  field: Toggle
  label: string
  hint: string
  onSaved?: () => void
}): React.JSX.Element {
  const checked = useSettings((s) => s[field])

  return (
    <Field orientation="horizontal">
      <FieldContent>
        <SettingLabel field={field} htmlFor={field}>
          {label}
        </SettingLabel>
        <FieldDescription>{hint}</FieldDescription>
      </FieldContent>
      <Switch
        id={field}
        checked={checked}
        onCheckedChange={(next) => void updateSettings({ [field]: next }).then(onSaved)}
      />
    </Field>
  )
}
