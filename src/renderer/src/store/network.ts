import type { QueryClient } from '@tanstack/react-query'
import { create } from 'zustand'
import { requestMyShows } from '@renderer/store/myshowsSync'
import { retrySaves } from '@renderer/store/saving'
import { updateSettings, useSettings } from '@renderer/store/settings'
import { requestSync } from '@renderer/store/shikimoriSync'

const PAUSE = 15_000

/** Lives apart from the setting, so the mode turned on by hand never turns off by itself */
export const useNetwork = create<{ lost: boolean }>()(() => ({ lost: false }))

export function useOffline(): boolean {
  const manual = useSettings((s) => s.offline)
  const lost = useNetwork((s) => s.lost)
  return manual || lost
}

let client: QueryClient
let checking: Promise<void> | undefined
let checkedAt = 0

function resume(): void {
  void client.invalidateQueries()
  requestSync()
  requestMyShows()
  retrySaves()
}

async function check(): Promise<void> {
  if (useSettings.getState().offline) return
  const online = await window.api.online()
  checkedAt = Date.now()
  const { lost } = useNetwork.getState()
  useNetwork.setState({ lost: !online })
  if (lost && online) resume()
}

const checkNetwork = (): Promise<void> =>
  (checking ??= check()
    .catch(console.warn)
    .finally(() => (checking = undefined)))

export const goOnline = (): Promise<void> =>
  useSettings.getState().offline ? updateSettings({ offline: false }) : checkNetwork()

export function followNetwork(queryClient: QueryClient): void {
  client = queryClient
  void checkNetwork()

  // With Docker or a VPN the browser sees a network even without the internet, so failures count too
  window.addEventListener('online', () => void checkNetwork())
  window.addEventListener('offline', () => void checkNetwork())
  client.getQueryCache().subscribe((e) => {
    if (e.type !== 'updated' || e.action.type !== 'error') return
    if (Date.now() - checkedAt > PAUSE) void checkNetwork()
  })
  setInterval(() => useNetwork.getState().lost && void checkNetwork(), PAUSE)

  // The main process lets requests through only after it has saved the setting
  let { offline } = useSettings.getState()
  window.api.config.onChange((c) => {
    if (offline && !c.offline) {
      resume()
      void checkNetwork()
    }
    offline = c.offline
  })
}
