import {
  IconDownload,
  IconFileExport,
  IconFileImport,
  IconFileZip,
  IconRefresh
} from '@tabler/icons-react'
import { useQuery } from '@tanstack/react-query'
import { useRef } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import SavedInput from '@renderer/components/settings/SavedInput'
import { Button } from '@renderer/components/ui/button'
import SettingLabel from '@renderer/components/settings/SettingLabel'
import SyncParts from '@renderer/components/settings/SyncParts'
import { Field, FieldDescription, FieldLegend, FieldSet } from '@renderer/components/ui/field'
import { useFinished } from '@renderer/hooks/useFinished'
import { saveFile } from '@renderer/lib/utils'
import { letterboxdCsv, watchedTitles } from '@renderer/lib/watch'
import {
  feedQuery,
  importLetterboxd,
  setFeedUser,
  useFeed,
  useImport
} from '@renderer/store/letterboxd'
import { useLibrary } from '@renderer/store/library'
import { markSaved } from '@renderer/store/settings'

const link = (href: string): React.JSX.Element => <a href={href} target="_blank" rel="noreferrer" />

export default function Letterboxd(): React.JSX.Element {
  const { t } = useTranslation()
  const { history, ratings } = useLibrary()
  const finished = useFinished()
  const file = useRef<HTMLInputElement>(null)
  const { step, done, total, missing } = useImport()
  const user = useFeed((s) => s.user)
  const { data, isError, isSuccess } = useQuery(feedQuery(user))

  const profile = !user
    ? 'empty'
    : isError
      ? 'failed'
      : data === null
        ? 'missing'
        : isSuccess
          ? 'ok'
          : 'check'
  const films = watchedTitles(history, finished)
    .map(({ item }) => item)
    .filter(({ type }) => type === 'movie')

  return (
    <>
      <SyncParts service="letterboxd" />
      <FieldSet>
        <FieldLegend>
          <IconFileImport />
          {t('letterboxd.load-title')}
        </FieldLegend>
        <FieldDescription>
          <Trans
            i18nKey="letterboxd.load-hint"
            components={{ a: link('https://letterboxd.com/settings/data/') }}
          />
        </FieldDescription>
        <Field>
          <div className="flex">
            <Button
              variant="secondary"
              disabled={step === 'running'}
              onClick={() => file.current?.click()}
            >
              <IconFileZip />
              {t('letterboxd.load')}
            </Button>
            <input
              ref={file}
              type="file"
              accept=".zip"
              hidden
              onChange={(e) => {
                void importLetterboxd(e.currentTarget.files![0])
                e.currentTarget.value = ''
              }}
            />
          </div>
          <FieldDescription
            role="status"
            className={step === 'bad-file' || step === 'failed' ? 'text-destructive' : undefined}
          >
            {step && t(`letterboxd.${step}`, { done, total, found: done - missing.length })}{' '}
            {step === 'done' &&
              missing.length > 0 &&
              t('letterboxd.missing', { names: missing.join('; ') })}
          </FieldDescription>
        </Field>
      </FieldSet>
      <FieldSet>
        <FieldLegend>
          <IconRefresh />
          {t('letterboxd.feed-title')}
        </FieldLegend>
        <FieldDescription>{t('letterboxd.feed-hint')}</FieldDescription>
        <Field>
          <SettingLabel field="letterboxdUser" htmlFor="letterboxd-user">
            {t('letterboxd.user')}
          </SettingLabel>
          <SavedInput
            key={user}
            id="letterboxd-user"
            pattern="[A-Za-z0-9_]+"
            value={user}
            rule={t('letterboxd.user-rule')}
            onSave={(name) => {
              setFeedUser(name)
              markSaved('letterboxdUser')
            }}
          />
          <FieldDescription
            role="status"
            className={isError || data === null ? 'text-destructive' : undefined}
          >
            {t(`letterboxd.user-${profile}`)}
          </FieldDescription>
        </Field>
      </FieldSet>
      <FieldSet>
        <FieldLegend>
          <IconFileExport />
          {t('letterboxd.save-title')}
        </FieldLegend>
        <FieldDescription>
          <Trans
            i18nKey="letterboxd.save-hint"
            components={{ a: link('https://letterboxd.com/import/') }}
          />
        </FieldDescription>
        <Field>
          <div className="flex">
            <Button
              variant="secondary"
              disabled={!films.length}
              onClick={() =>
                saveFile('letterboxd.csv', letterboxdCsv(films, history, ratings), 'text/csv')
              }
            >
              <IconDownload />
              {t('letterboxd.save')}
            </Button>
          </div>
          <FieldDescription>{t('letterboxd.save-count', { films: films.length })}</FieldDescription>
        </Field>
      </FieldSet>
    </>
  )
}
