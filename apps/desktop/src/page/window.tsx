// Kakite's own window. The five places are the same ones as on the web.
import '@kakite/ui/look.css'
import './window.css'
import type { Engine } from '@kakite/ui/engine/engine'
import { Kakite } from '@kakite/ui/kakite'
import { thisIs } from '@kakite/ui/engine/device'
import { sensesPage } from '@kakite/ui/engine/senses/page'
import { wearSaved } from '@kakite/ui/engine/look'
import { StrictMode, useEffect, useEffectEvent, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { mac, thisMac } from './bridge.ts'
import { itsEngine } from './one-engine.tsx'

thisIs({ ...thisMac, signsAtNotch: () => void mac.ask('signInKakite') })
wearSaved()

const RETRY_MS = 12_000,
  RECHECK_MS = 60_000

function ConnectionNotice({ engine }: { engine: Engine }) {
  const [service, report] = useState<'ready' | 'live' | 'server'>('ready')
  const [checking, show] = useState(false)
  const retry = useRef<() => void>(undefined)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined,
      active = true,
      busy = false
    let wasDown = false
    async function check() {
      if (busy) return
      clearTimeout(timer)
      busy = true
      show(true)
      const state = await mac.ask('connection').catch(() => 'server' as const)
      if (!active) return
      if (wasDown && state === 'ready') engine.live.cameBack()
      wasDown = state !== 'ready'
      report(state)
      show(false)
      busy = false
      timer = setTimeout(() => void check(), state === 'ready' ? RECHECK_MS : RETRY_MS)
    }
    const refresh = () => void check()
    retry.current = refresh
    refresh()
    window.addEventListener('online', refresh)
    window.addEventListener('offline', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      retry.current = undefined
      active = false
      clearTimeout(timer)
      window.removeEventListener('online', refresh)
      window.removeEventListener('offline', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [engine])
  if (service === 'ready') return null
  return (
    <aside className="kakite-desk server-warning" role="status">
      <span>{service === 'server' ? 'Kakite can’t reach its server.' : 'Kakite lost its live connection.'}</span>
      <button type="button" disabled={checking} onClick={() => retry.current?.()}>
        {checking ? 'Checking…' : 'Try again'}
      </button>
    </aside>
  )
}

function Window({ engine }: { engine: Engine }) {
  const [path, setPath] = useState(location.pathname)
  useEffect(() => {
    const back = () => setPath(location.pathname)
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])
  const go = (to: string, replace = false) => {
    if (to !== location.pathname) history[replace ? 'replaceState' : 'pushState'](null, '', to)
    setPath(to)
  }
  const sentTo = useEffectEvent(go)
  useEffect(() => mac.hear('go', (to) => sentTo(to)), [])
  return (
    <>
      <Kakite path={path} go={go} engine={engine} />
      <ConnectionNotice engine={engine} />
    </>
  )
}

const engine = await itsEngine(),
  root = createRoot(document.getElementById('page')!)
root.render(
  <StrictMode>
    <Window engine={engine} />
  </StrictMode>,
)
const noPress = engine.presses.from(document),
  noSenses = sensesPage(engine, document)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) engine.live.isBackInFront()
})
// The engine goes on without this window. What it still held of it would never go away again.
window.addEventListener('pagehide', () => {
  noPress()
  noSenses()
  root.unmount()
  engine.first.closes('window')
  engine.mayI.forget()
})
