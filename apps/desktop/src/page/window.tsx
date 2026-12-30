// Kakite's own window. The five places are the same ones as on the web.
import '@kakite/ui/look.css'
import './window.css'
import { observeCameras } from '@kakite/core/signing/camera'
import { Kakite } from '@kakite/ui/kakite'
import { thisIs } from '@kakite/ui/device'
import { wearSaved } from '@kakite/ui/wear'
import { StrictMode, useEffect, useEffectEvent, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { mac, thisMac } from './bridge.ts'

observeCameras(active => void mac.ask('windowCamera', active))
window.addEventListener('pagehide', () => void mac.ask('windowCamera', false))
thisIs(thisMac)
wearSaved()

function Window() {
  const [path, setPath] = useState(location.pathname)
  useEffect(() => {
    const back = () => setPath(location.pathname)
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])
  const go = (to: string, replace = false) => { if (to !== location.pathname) history[replace ? 'replaceState' : 'pushState'](null, '', to); setPath(to) }
  const sentTo = useEffectEvent(go)
  useEffect(() => mac.hear('go', (to) => sentTo(to)), [])
  return <Kakite path={path} go={go} />
}

createRoot(document.getElementById('page')!).render(<StrictMode><Window /></StrictMode>)
