import { app, session } from 'electron'
import { getConfig } from './config'

const TYPES = { 'http:': 'PROXY', 'https:': 'HTTPS', 'socks4:': 'SOCKS4', 'socks5:': 'SOCKS5' }

export async function applyProxy(): Promise<void> {
  const { proxy } = getConfig()
  const { defaultSession } = session
  if (proxy) {
    const { protocol, host } = new URL(proxy)
    const route = JSON.stringify(`${TYPES[protocol]} ${host}`)
    const script = `function FindProxyForURL(url, host) {
      return /(^|\\.)(themoviedb|tmdb)\\.org$/.test(host) ? ${route} : 'DIRECT'
    }`
    await defaultSession.setProxy({
      mode: 'pac_script',
      pacScript: `data:application/x-ns-proxy-autoconfig;base64,${Buffer.from(script).toString('base64')}`
    })
  } else await defaultSession.setProxy({ mode: 'system' })
  await defaultSession.clearAuthCache()
  await defaultSession.closeAllConnections()
}

export function answerProxyLogin(): void {
  app.on('login', (event, _contents, { firstAuthAttempt }, { isProxy, host }, callback) => {
    const { proxy, proxyLogin, proxyPassword } = getConfig()
    if (!isProxy || !firstAuthAttempt || !proxy || !proxyLogin) return
    if (new URL(proxy).hostname !== host) return
    event.preventDefault()
    callback(proxyLogin, proxyPassword)
  })
}
