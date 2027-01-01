// One Kakite for both pages. The notch's page makes the engine, because it's there for as long as Kakite is. The window is opened by that page and reads the same one.
import { newEngine, type Engine } from '@kakite/ui/engine/engine'
import { KeepsGoing } from '@kakite/ui/use/keeps-going'
import { EngineProvider } from '@kakite/ui/use/provider'
import { createRoot } from 'react-dom/client'
import { mac } from './bridge.ts'

declare global {
  interface Window {
    kakite?: Engine
  }
}
/** It's there a moment after the notch, so this is only long when the notch starts again. */
const LOOKS_AGAIN_MS = 30

/** In the notch's page, once. From here on it's alive, whatever is on the screen. */
export function makesEngine() {
  const engine = newEngine()
  engine.begin()
  window.kakite = engine
  engine.deeds.goesBy((address) => void mac.ask('open', address))
  mac.hear('facts', (news) => engine.first.put(news))
  // What the Mac knew before this page was there. Anything newer that came meanwhile stays.
  const askedAt = Date.now()
  void mac.ask('facts').then((facts) => engine.first.put(facts, askedAt))
  createRoot(document.createElement('div')).render(
    <EngineProvider engine={engine}>
      <KeepsGoing />
    </EngineProvider>,
  )
  return engine
}
/** In the window. It never makes one of its own: then there would be two cameras, and two of every talk. */
export async function itsEngine(): Promise<Engine> {
  for (;;) {
    const engine = window.kakite ?? (window.opener as Window | null)?.kakite
    if (engine) return engine
    await new Promise((later) => {
      setTimeout(later, LOOKS_AGAIN_MS)
    })
  }
}
