import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { CardItem } from '@renderer/components/home/Top'
import type { WatchedTitle } from '@renderer/lib/watch'
import { files } from '@renderer/store/files'

interface MyShows {
  login: string
  token: string
  seen: Record<number, { item: CardItem | null; mark: string; watched: number[]; score?: number }>
  dirty: Record<string, CardItem>
  finished: Record<number, WatchedTitle | null>
}

export const useMyShows = create<MyShows>()(
  persist((): MyShows => ({ login: '', token: '', seen: {}, dirty: {}, finished: {} }), {
    name: 'myshows',
    storage: createJSONStorage(() => files)
  })
)
