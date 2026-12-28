import './assets/main.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import ErrorBoundary from './components/global/ErrorBoundary'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useSettings } from './store/settings'
import { syncMyShows } from './store/myshowsSync'
import { syncShikimori } from './store/shikimoriSync'
import { followNetwork } from './store/network'
import { followSaves } from './store/saving'
import { followPlayer } from './store/watching'
import i18n from './i18n'

const queryClient = new QueryClient({
  defaultOptions: { queries: { networkMode: 'always', refetchOnReconnect: true, retry: 1 } }
})

async function bootstrap(): Promise<void> {
  const cfg = await window.api.config.get()
  useSettings.setState(cfg)
  await i18n.changeLanguage(cfg.language)

  useSettings.subscribe((s) => {
    if (s.language !== i18n.language) void i18n.changeLanguage(s.language)
  })

  window.api.config.onChange((c) => useSettings.setState(c))
  syncShikimori(queryClient)
  syncMyShows(queryClient)
  followPlayer(queryClient)
  followSaves(queryClient)
  followNetwork(queryClient)
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <App />
        </QueryClientProvider>
      </ErrorBoundary>
    </StrictMode>
  )
}

void bootstrap()
