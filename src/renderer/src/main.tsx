import './assets/main.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useSettings } from './store/settings'
import { setProgress } from './store/library'
import { syncShikimori } from './store/shikimoriSync'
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
  window.api.player.onProgress(setProgress)
  syncShikimori(queryClient)
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </StrictMode>
  )
}

void bootstrap()
