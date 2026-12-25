import { useEffect, useEffectEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@renderer/components/ui/button'
import { useCounts } from '@renderer/hooks/usePick'
import { optionsOf, QUESTIONS, type Answers, type Option, type Question } from '@renderer/lib/pick'
import { cn } from '@renderer/lib/utils'
import { startOver } from '@renderer/store/pick'

export default function Questions(): React.JSX.Element {
  const [params] = useSearchParams()
  useEffect(startOver, [])

  const question = QUESTIONS.find((q) => !params.has(q))
  if (!question) return <Navigate replace to={`/pick/cards?${params}`} />
  return <Ask key={question} question={question} answers={Object.fromEntries(params)} />
}

function Ask({ question, answers }: { question: Question; answers: Answers }): React.JSX.Element {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const options = optionsOf(question, answers)
  const counts = useCounts(options.map((option) => ({ ...answers, [question]: option })))

  const answer = (option: Option): void => {
    const next = { ...answers, [question]: option } as Record<string, string>
    const page = QUESTIONS.every((q) => next[q]) ? 'cards' : 'questions'
    void navigate(`/pick/${page}?${new URLSearchParams(next)}`)
  }
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.ctrlKey || e.altKey || e.metaKey || (e.target as Element).closest('input')) return
    const i = Number(e.key) - 1
    if (options[i] && counts[i] !== 0) answer(options[i])
  })
  useEffect(() => {
    const listen = (e: KeyboardEvent): void => onKey(e)
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  }, [])

  const step = QUESTIONS.indexOf(question)
  return (
    <div className="animate-appear mx-auto flex min-h-[calc(100vh-9rem)] w-full max-w-3xl flex-col items-center justify-center gap-7 px-12">
      <div className="flex gap-2">
        {QUESTIONS.map((q, i) => (
          <span
            key={q}
            className={cn('h-1 w-7 rounded-full', i <= step ? 'bg-yellow-400' : 'bg-foreground/20')}
          />
        ))}
        <span className="sr-only">
          {t('pick.step', { step: step + 1, total: QUESTIONS.length })}
        </span>
      </div>
      <h1 className="font-heading text-center text-4xl font-bold tracking-tight text-balance">
        {t(`pick.ask.${question}`)}
      </h1>
      <div className="grid w-full grid-cols-2 gap-3">
        {options.map((option, i) => (
          <button
            key={option}
            type="button"
            autoFocus={i === 0}
            disabled={counts[i] === 0}
            onClick={() => answer(option)}
            className="bg-card enabled:hover:bg-accent focus-visible:ring-foreground flex min-h-16 items-center gap-4 rounded-xl px-5 py-3 text-left text-lg transition-colors outline-none last:odd:col-span-2 focus-visible:ring-2 disabled:opacity-50"
          >
            <kbd className="text-foreground/60 rounded border px-1.5 text-sm">{i + 1}</kbd>
            <span className="flex-1">{t(`pick.answer.${option}`)}</span>
            <span className="text-foreground/60 text-sm">
              {counts[i] === undefined ? null : t('pick.count', { count: counts[i] })}
            </span>
          </button>
        ))}
      </div>
      <Button
        variant="link"
        className="text-foreground/70 text-base"
        nativeButton={false}
        render={
          <Link to={`/pick/cards?${new URLSearchParams(answers as Record<string, string>)}`} />
        }
      >
        {t('pick.enough')}
      </Button>
    </div>
  )
}
