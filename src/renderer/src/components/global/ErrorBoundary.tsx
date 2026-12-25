import { IconRefresh } from '@tabler/icons-react'
import { Component } from 'react'
import { useTranslation } from 'react-i18next'
import { version } from '../../../../../package.json'
import { Button } from '@renderer/components/ui/button'

function Crash({ error }: { error: unknown }): React.JSX.Element {
  const { t } = useTranslation()
  const stack = (error instanceof Error && error.stack) || String(error)
  // The install path can contain the user's name, and this text goes to public bug reports
  const text = stack.replaceAll(new URL('.', window.location.href).href, '')

  return (
    <main role="alert" className="flex flex-col items-start gap-4 p-12">
      <h1 className="page-title">{t('error.crash')}</h1>
      <p>{t('error.crash-hint')}</p>
      <Button
        onClick={() => {
          window.location.hash = ''
          window.location.reload()
        }}
      >
        <IconRefresh />
        {t('error.restart')}
      </Button>
      <pre className="bg-muted max-h-80 w-full overflow-y-auto rounded-md p-3 text-xs break-all whitespace-pre-wrap select-text">
        {`Outro ${version}\n${text}`}
      </pre>
    </main>
  )
}

export default class ErrorBoundary extends Component<
  { children: React.ReactNode },
  { failure?: { error: unknown } }
> {
  state: { failure?: { error: unknown } } = {}

  static getDerivedStateFromError(error: unknown): { failure: { error: unknown } } {
    return { failure: { error } }
  }

  render(): React.ReactNode {
    const { failure } = this.state
    return failure ? <Crash error={failure.error} /> : this.props.children
  }
}
