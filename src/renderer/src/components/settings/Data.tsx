import { IconDownload, IconUpload } from '@tabler/icons-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@renderer/components/ui/button'
import { Field, FieldDescription } from '@renderer/components/ui/field'
import { saveFile } from '@renderer/lib/utils'
import { exportLibrary, importLibrary, useLibrary } from '@renderer/store/library'

export default function Data(): React.JSX.Element {
  const { t } = useTranslation()
  const file = useRef<HTMLInputElement>(null)
  const [result, setResult] = useState<'done' | 'failed'>()
  const favorites = useLibrary((s) => s.favorites.length)
  const history = useLibrary((s) => Object.keys(s.history).length)

  return (
    <Field>
      <FieldDescription>{t('settings.data-hint')}</FieldDescription>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          onClick={() => saveFile('outro.json', exportLibrary(), 'application/json')}
        >
          <IconDownload />
          {t('settings.export')}
        </Button>
        <Button variant="secondary" onClick={() => file.current?.click()}>
          <IconUpload />
          {t('settings.import')}
        </Button>
        <input
          ref={file}
          type="file"
          accept=".json"
          hidden
          onChange={async (e) => {
            const input = e.currentTarget
            try {
              importLibrary(await input.files![0].text())
              setResult('done')
            } catch (error) {
              console.error(error)
              setResult('failed')
            }
            input.value = ''
          }}
        />
      </div>
      <FieldDescription
        role="status"
        className={result === 'failed' ? 'text-destructive' : undefined}
      >
        {result && t(`settings.data-${result}`, { favorites, history })}
      </FieldDescription>
    </Field>
  )
}
