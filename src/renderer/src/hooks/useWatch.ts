import { useEffect } from 'react'
import type { CardItem } from '@renderer/components/home/Top'
import { cardKey, type Season } from '@renderer/lib/watch'
import { useWatching, watcher, type Picking, type Watcher } from '@renderer/store/watching'
import type { DubProgress } from '../../../shared/files'

interface Watch extends Watcher {
  opening: boolean
  dubbing: DubProgress | null
  loading: string | undefined
  picking: Picking | null
  setPicking: (picking: Picking | null) => void
}

export function useWatch(item: CardItem, seasons: Season[]): Watch {
  const card = cardKey(item)
  const { opening, dubbing, picking, loading } = useWatching()

  useEffect(() => {
    useWatching.setState({ page: card, picking: null })
    return () => useWatching.setState({ page: null, picking: null })
  }, [card])

  return {
    ...watcher(item, seasons),
    opening: opening === card,
    dubbing: opening === card ? dubbing : null,
    loading: loading?.card === card ? loading.hash : undefined,
    picking,
    setPicking: (next) => useWatching.setState({ picking: next })
  }
}
