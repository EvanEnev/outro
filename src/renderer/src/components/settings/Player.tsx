import { IconFolderOpen, IconPlayerPlay } from '@tabler/icons-react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import PlayerLog from '@renderer/components/global/PlayerLog'
import SettingLabel from '@renderer/components/settings/SettingLabel'
import { Button } from '@renderer/components/ui/button'
import { Checkbox } from '@renderer/components/ui/checkbox'
import { Field, FieldContent, FieldDescription } from '@renderer/components/ui/field'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@renderer/components/ui/select'
import { updateSettings, useSettings } from '@renderer/store/settings'

function AutoNext(): React.JSX.Element {
  const { t } = useTranslation()
  const checked = useSettings((s) => s.autoNext)
  return (
    <Field orientation="horizontal">
      <Checkbox
        id="autoNext"
        checked={checked}
        onCheckedChange={(next) => updateSettings({ autoNext: next })}
      />
      <FieldContent>
        <SettingLabel field="autoNext" htmlFor="autoNext">
          {t('settings.autoNext')}
        </SettingLabel>
        <FieldDescription>{t('settings.autoNext-hint')}</FieldDescription>
      </FieldContent>
    </Field>
  )
}

export default function Player(): React.JSX.Element {
  const { t } = useTranslation()
  const playerPath = useSettings((s) => s.playerPath)
  const { data: players = [] } = useQuery({
    queryKey: ['players'],
    queryFn: () => window.api.player.list(),
    staleTime: 0
  })
  const items = players.map(({ name, path }) => ({ value: path, label: name }))
  if (playerPath && !items.some((i) => i.value === playerPath)) {
    items.push({ value: playerPath, label: playerPath.split(/[\\/]/).at(-1)! })
  }

  return (
    <>
      <Field>
        <SettingLabel field="playerPath" htmlFor="player">
          <IconPlayerPlay />
          {t('settings.player')}
        </SettingLabel>
        <div className="flex gap-2">
          <Select
            items={items}
            value={playerPath || items[0]?.value || null}
            onValueChange={(value) => value && updateSettings({ playerPath: value })}
          >
            <SelectTrigger id="player" className="min-w-0 flex-1">
              <SelectValue placeholder={t('settings.player-none')} />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              {items.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="secondary"
            onClick={async () => {
              const path = await window.api.player.pickFile('player')
              if (path) updateSettings({ playerPath: path })
            }}
          >
            <IconFolderOpen />
            {t('settings.browse')}
          </Button>
        </div>
        <FieldDescription>{t('settings.player-hint')}</FieldDescription>
      </Field>
      <AutoNext />
      <PlayerLog />
    </>
  )
}
