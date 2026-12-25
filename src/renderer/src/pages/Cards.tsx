import { useEffect, useEffectEvent, useRef } from 'react'
import { useQueries, useQueryClient, type InfiniteData } from '@tanstack/react-query'
import {
  IconArrowBackUp,
  IconArrowLeft,
  IconArrowRight,
  IconArrowUp,
  IconPlayerPlayFilled
} from '@tabler/icons-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Page } from '@renderer/api/cards'
import { getSimilar } from '@renderer/api/pick'
import FadeImage from '@renderer/components/global/FadeImage'
import LoadError from '@renderer/components/global/LoadError'
import ItemCard from '@renderer/components/home/ItemCard'
import type { CardItem } from '@renderer/components/home/Top'
import SwipeCard from '@renderer/components/pick/SwipeCard'
import { Button } from '@renderer/components/ui/button'
import { Skeleton } from '@renderer/components/ui/skeleton'
import { detailsQuery } from '@renderer/hooks/useDetails'
import { deckKey, known, useDeck } from '@renderer/hooks/usePick'
import {
  insertAfter,
  QUESTIONS,
  rightLength,
  type Answers,
  type Collection,
  type Option
} from '@renderer/lib/pick'
import { cardKey } from '@renderer/lib/watch'
import type { ContentDetails } from '@renderer/pages/Details'
import { useLibrary } from '@renderer/store/library'
import { choose, ENOUGH, undo, useEvening, type Choice } from '@renderer/store/pick'
import { useSettings } from '@renderer/store/settings'
import { useSync } from '@renderer/store/shikimoriSync'

export default function Cards(): React.JSX.Element {
  const [params] = useSearchParams()
  const liked = useEvening((s) => s.liked)

  if (liked.length >= ENOUGH) return <Evening liked={liked} />
  return <Deck key={String(params)} answers={Object.fromEntries(params)} />
}

const KEYS: Record<string, Choice | 'undo'> = {
  ArrowLeft: 'no',
  ArrowUp: 'seen',
  ArrowRight: 'yes',
  ArrowDown: 'undo'
}

const FLIGHT: Record<Choice, string> = {
  no: 'translateX(-90%) rotate(-9deg)',
  seen: 'translateY(-90%)',
  yes: 'translateX(90%) rotate(9deg)'
}

function Deck({ answers }: { answers: Answers }): React.JSX.Element {
  const { t } = useTranslation()
  const client = useQueryClient()
  const language = useSettings((s) => s.contentLanguage)
  const library = useLibrary()
  const finished = useSync((s) => s.finished)
  const { liked, handled, last } = useEvening()
  const query = useDeck(answers)

  const seen = known(library, finished)
  const details = (item: CardItem): ReturnType<typeof detailsQuery> =>
    detailsQuery(item.type, item.id, language)
  const left = (query.data ?? []).filter((item) => {
    if (seen.has(cardKey(item)) || handled.includes(cardKey(item))) return false
    const state = client.getQueryState<ContentDetails>(details(item).queryKey!)
    return state?.status !== 'error' && (!state?.data || rightLength(state.data, answers.time))
  })
  const [current, next] = left
  const loaded = useQueries({ queries: left.slice(0, 3).map(details) })
  const data = loaded[0]?.data

  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } = query
  const more = left.length < 6 && hasNextPage && !isFetching && !isFetchNextPageError
  useEffect(() => {
    if (more) void fetchNextPage()
  }, [more, fetchNextPage])

  const card = useRef<HTMLElement>(null)
  const flying = useRef(false)
  const shown = useRef(current)
  useEffect(() => void (shown.current = current), [current])

  const refine = async (item: CardItem): Promise<void> => {
    const similar = await getSimilar(item, answers, language)
    client.setQueryData<InfiniteData<Page>>(deckKey(answers, language), (deck) => {
      const after = shown.current
      if (!deck || !after) return deck
      const pages = deck.pages.map((p) => ({ ...p, items: insertAfter(p.items, after, similar) }))
      return { ...deck, pages }
    })
  }

  const decide = async (choice: Choice): Promise<void> => {
    if (!current || !data || !card.current || flying.current) return
    flying.current = true
    card.current.dataset.choice = choice
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    await card.current.animate(
      { transform: FLIGHT[choice], opacity: 0 },
      { duration: calm ? 0 : 280, easing: 'ease-in', fill: 'forwards' }
    ).finished
    flying.current = false
    choose(current, choice, data.seasons)
    if (choice === 'yes' && !answers.collection) refine(current).catch(console.error)
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const action = KEYS[e.key]
    if (!action || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    if ((e.target as Element).closest('header, input, [role=dialog]')) return
    e.preventDefault()
    if (action === 'undo') undo()
    else void decide(action)
  })
  useEffect(() => {
    const listen = (e: KeyboardEvent): void => onKey(e)
    window.addEventListener('keydown', listen, true)
    return () => window.removeEventListener('keydown', listen, true)
  }, [])

  const given = QUESTIONS.filter((q) => answers[q] && answers[q] !== 'any')
  const without = (question: string): string =>
    String(
      new URLSearchParams(
        Object.entries(answers).filter(
          ([q]) => q !== question && !(question === 'type' && q === 'time')
        )
      )
    )
  const finishedDeck = !current && !hasNextPage && !isFetching

  return (
    <div className="flex min-h-[calc(100vh-9rem)] flex-col items-center justify-center gap-6 overflow-x-clip px-12">
      <div className="fixed inset-0 -z-10 overflow-hidden">
        {current?.poster ? (
          <FadeImage
            key={current.poster}
            src={current.poster}
            className="size-full scale-125 object-cover blur-3xl data-loaded:opacity-25"
          />
        ) : null}
      </div>
      <h1 className="sr-only">{t('pick.title')}</h1>
      <p className="sr-only" aria-live="polite">
        {data?.title}
      </p>

      <div className="flex w-full max-w-4xl items-center justify-between gap-6">
        <div className="flex flex-wrap gap-2">
          {given.map((question) => (
            <Button
              key={question}
              size="sm"
              variant="secondary"
              className="rounded-full px-3.5"
              title={t(`pick.ask.${question}`)}
              nativeButton={false}
              render={<Link to={`/pick/questions?${without(question)}`} />}
            >
              {t(`pick.answer.${answers[question] as Option}`)}
            </Button>
          ))}
          {given.length ? null : (
            <span className="section-title">
              {answers.collection
                ? t(`pick.collection.${answers.collection as Collection}`)
                : t('pick.cards')}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          <span className="text-foreground/70">{t('pick.tonight')}</span>
          {Array.from({ length: ENOUGH }, (_, i) =>
            liked[i] ? (
              <img
                key={i}
                src={liked[i].poster!}
                alt={liked[i].title}
                title={liked[i].title}
                className="animate-appear h-14 w-9.5 rounded object-cover"
              />
            ) : (
              <span
                key={i}
                className="border-foreground/35 h-14 w-9.5 rounded border border-dashed"
              />
            )
          )}
        </div>
      </div>

      {query.isLoadingError || (isFetchNextPageError && !current) ? (
        <LoadError onRetry={() => (query.isLoadingError ? query.refetch() : fetchNextPage())} />
      ) : finishedDeck ? (
        <div className="flex flex-col items-center gap-4 py-16 text-center">
          <p className="max-w-[45ch] text-lg text-balance">{t('pick.empty')}</p>
          <Button
            variant="secondary"
            className="h-12 px-6 text-base"
            nativeButton={false}
            render={<Link to="/pick" />}
          >
            {t('pick.again')}
          </Button>
        </div>
      ) : (
        <>
          <div className="relative h-[calc(100vh-20rem)] max-h-112 w-full max-w-4xl">
            {next ? <SwipeCard key={cardKey(next)} item={next} data={loaded[1]?.data} /> : null}
            {current && data ? (
              <SwipeCard
                key={cardKey(current)}
                ref={card}
                item={current}
                data={data}
                onChoose={(choice) => void decide(choice)}
              />
            ) : (
              <Skeleton key="wait" className="absolute inset-0 rounded-2xl" />
            )}
          </div>
          <div className="mt-2 flex gap-3">
            <Button
              className="size-12"
              variant="ghost"
              disabled={!last}
              aria-label={t('pick.undo')}
              title={t('pick.undo')}
              onClick={undo}
            >
              <IconArrowBackUp className="size-5" />
            </Button>
            <Button
              className="h-12 px-6 text-base"
              variant="secondary"
              disabled={!data}
              onClick={() => void decide('no')}
            >
              <IconArrowLeft className="opacity-60" />
              {t('pick.no')}
            </Button>
            <Button
              className="h-12 px-6 text-base"
              variant="secondary"
              disabled={!data}
              onClick={() => void decide('seen')}
            >
              <IconArrowUp className="opacity-60" />
              {t('pick.seen')}
            </Button>
            <Button
              className="h-12 px-6 text-base"
              disabled={!data}
              onClick={() => void decide('yes')}
            >
              {t('pick.yes')}
              <IconArrowRight className="opacity-60" />
            </Button>
          </div>
        </>
      )}
    </div>
  )
}

function Evening({ liked }: { liked: CardItem[] }): React.JSX.Element {
  const { t } = useTranslation()

  return (
    <div className="animate-appear mx-auto flex max-w-3xl flex-col items-center gap-8 px-12">
      <div className="text-center">
        <h1 className="page-title">{t('pick.done')}</h1>
        <p className="text-foreground/70 mt-1.5">{t('pick.done-hint')}</p>
      </div>
      <div className="grid w-full grid-cols-3 gap-7">
        {liked.map((item) => (
          <div key={cardKey(item)} className="flex flex-col justify-between gap-3">
            <ItemCard data={item} />
            <Button
              className="h-11 text-base"
              nativeButton={false}
              render={<Link to={`/${item.type}/${item.id}`} />}
            >
              <IconPlayerPlayFilled />
              {t('details.watch')}
            </Button>
          </div>
        ))}
      </div>
      <div className="flex gap-3">
        <Button
          variant="secondary"
          className="h-12 px-6 text-base"
          onClick={() => useEvening.setState({ liked: [], last: null })}
        >
          {t('pick.more')}
        </Button>
        <Button
          variant="secondary"
          className="h-12 px-6 text-base"
          nativeButton={false}
          render={<Link to="/pick" />}
        >
          {t('pick.again')}
        </Button>
      </div>
    </div>
  )
}
