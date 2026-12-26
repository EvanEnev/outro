import { IconBookmarkPlus, IconFileImport, IconStar } from '@tabler/icons-react'
import { useMutation } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { findByKinopoisk } from '@renderer/api/kinopoisk'
import SavedInput from '@renderer/components/settings/SavedInput'
import SettingLabel from '@renderer/components/settings/SettingLabel'
import SwitchField from '@renderer/components/settings/SwitchField'
import { Button } from '@renderer/components/ui/button'
import { Checkbox } from '@renderer/components/ui/checkbox'
import { Field, FieldDescription, FieldLegend, FieldSet } from '@renderer/components/ui/field'
import { useKinopoiskVotes } from '@renderer/hooks/useKinopoiskVotes'
import { kinopoiskIds } from '@renderer/lib/kinopoisk'
import { cardKey } from '@renderer/lib/watch'
import { addFavorite } from '@renderer/store/library'
import { updateSettings, useSettings } from '@renderer/store/settings'
import { KINOPOISK_API_URL } from '../../../../shared/kinopoisk'

const PROBLEMS = ['denied', 'limit', 'missing']

function Votes(): React.JSX.Element {
  const { t } = useTranslation()
  const { kinopoiskUser, kinopoiskKey } = useSettings()
  const { data, error, isFetching } = useKinopoiskVotes()
  const problem = error && (PROBLEMS.find((p) => p === error.message) ?? 'offline')

  return (
    <FieldSet>
      <FieldLegend>
        <IconStar />
        {t('kinopoisk.votes-title')}
      </FieldLegend>
      <FieldDescription>
        <Trans
          i18nKey="kinopoisk.votes-hint"
          components={{ a: <a href={KINOPOISK_API_URL} target="_blank" rel="noreferrer" /> }}
        />
      </FieldDescription>
      <div className="grid grid-cols-2 gap-4">
        <Field>
          <SettingLabel field="kinopoiskUser" htmlFor="kinopoisk-user">
            {t('kinopoisk.user')}
          </SettingLabel>
          <SavedInput
            key={kinopoiskUser}
            id="kinopoisk-user"
            placeholder="kinopoisk.ru/user/…"
            pattern="(.*/user/)?[\\w\\-]+/?"
            value={kinopoiskUser}
            rule={t('kinopoisk.user-rule')}
            onSave={(text) =>
              void updateSettings({
                kinopoiskUser: text.replace(/^.*\/user\//, '').replace('/', '')
              })
            }
          />
        </Field>
        <Field>
          <SettingLabel field="kinopoiskKey" htmlFor="kinopoisk-key">
            {t('settings.parser-key')}
          </SettingLabel>
          <SavedInput
            id="kinopoisk-key"
            type="password"
            value={kinopoiskKey}
            onSave={(key) => void updateSettings({ kinopoiskKey: key })}
          />
        </Field>
      </div>
      <FieldDescription role="status" className={problem ? 'text-destructive' : undefined}>
        {isFetching
          ? t('kinopoisk.votes-check')
          : problem
            ? t(`kinopoisk.votes-${problem}`)
            : data === null
              ? t('kinopoisk.votes-wait')
              : data !== undefined
                ? t('kinopoisk.votes-ok', { count: data })
                : null}
      </FieldDescription>
      <SwitchField
        field="kinopoiskRatings"
        label={t('sync.Ratings')}
        hint={t('kinopoisk.Ratings')}
      />
      <SwitchField
        field="kinopoiskWatched"
        label={t('sync.Watched')}
        hint={t('kinopoisk.Watched')}
      />
    </FieldSet>
  )
}

export default function Kinopoisk(): React.JSX.Element {
  const { t } = useTranslation()
  const file = useRef<HTMLInputElement>(null)
  const [skipped, setSkipped] = useState<string[]>([])
  const [added, setAdded] = useState<number>()
  const { mutate, data, isPending, isError, reset } = useMutation({
    mutationFn: async (pages: File[]) => {
      const texts = await Promise.all(pages.map((page) => page.text()))
      const ids = kinopoiskIds(texts.join('\n'))
      const cards = await findByKinopoisk(ids)
      return { found: [...cards.values()], missing: ids.filter((id) => !cards.has(id)) }
    },
    onMutate: () => {
      setSkipped([])
      setAdded(undefined)
    }
  })
  const chosen = data?.found.filter((item) => !skipped.includes(cardKey(item))) ?? []
  const empty = data && !data.found.length && !data.missing.length

  return (
    <>
      <SwitchField field="scores" label={t('kinopoisk.scores')} hint={t('kinopoisk.scores-hint')} />
      <Votes />
      <FieldSet>
        <FieldLegend>
          <IconFileImport />
          {t('kinopoisk.load-title')}
        </FieldLegend>
        <FieldDescription>{t('kinopoisk.load-hint')}</FieldDescription>
        <Field>
          <div className="flex">
            <Button variant="secondary" disabled={isPending} onClick={() => file.current?.click()}>
              <IconFileImport />
              {t('kinopoisk.load')}
            </Button>
            <input
              ref={file}
              type="file"
              accept=".html,.htm"
              multiple
              hidden
              onChange={(e) => {
                mutate([...e.currentTarget.files!])
                e.currentTarget.value = ''
              }}
            />
          </div>
          <FieldDescription
            role="status"
            className={isError || empty ? 'text-destructive' : undefined}
          >
            {isPending
              ? t('kinopoisk.running')
              : isError
                ? t('kinopoisk.failed')
                : empty
                  ? t('kinopoisk.empty')
                  : added !== undefined
                    ? t('kinopoisk.added', { count: added })
                    : null}
          </FieldDescription>
        </Field>
        {data?.found.length ? (
          <Field>
            <FieldDescription>{t('kinopoisk.choose')}</FieldDescription>
            <ul className="flex max-h-96 flex-col gap-3 overflow-y-auto py-1">
              {data.found.map((item) => {
                const key = cardKey(item)
                return (
                  <li key={key}>
                    <label className="flex items-center gap-3">
                      <Checkbox
                        checked={!skipped.includes(key)}
                        onCheckedChange={(checked) =>
                          setSkipped((s) => (checked ? s.filter((k) => k !== key) : [...s, key]))
                        }
                      />
                      {[item.title, item.subtitle].filter(Boolean).join(', ')}
                    </label>
                  </li>
                )
              })}
            </ul>
            <div className="flex">
              <Button
                disabled={!chosen.length}
                onClick={() => {
                  chosen.forEach(addFavorite)
                  setAdded(chosen.length)
                  reset()
                }}
              >
                <IconBookmarkPlus />
                {t('kinopoisk.add', { count: chosen.length })}
              </Button>
            </div>
          </Field>
        ) : null}
        {data?.missing.length ? (
          <FieldDescription>
            {t('kinopoisk.missing')}{' '}
            {data.missing.map((id, i) => (
              <span key={id}>
                {i ? ', ' : ''}
                <a href={`https://www.kinopoisk.ru/film/${id}/`} target="_blank" rel="noreferrer">
                  {id}
                </a>
              </span>
            ))}
          </FieldDescription>
        ) : null}
      </FieldSet>
    </>
  )
}
