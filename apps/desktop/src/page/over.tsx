// Kakite over whatever you're doing. It comes down from the top edge, and it's gone when you've finished.
import '@kakite/ui/look.css'
import './over.css'
import { EngineProvider } from '@kakite/ui/use/provider'
import { thisIs } from '@kakite/ui/engine/device'
import { sensesPage } from '@kakite/ui/engine/senses/page'
import { WindowProvider } from '@kakite/ui/parts/which-window'
import { wearSaved } from '@kakite/ui/engine/look'
import { createRoot } from 'react-dom/client'
import { mac, thisMac } from './bridge.ts'
import { makesEngine } from './one-engine.tsx'
import { Over } from './over/over.tsx'

/** Escape belongs to what's asked here, as long as it stands. */
function stands(gone: () => void) {
  void mac.ask('question', true)
  const stop = mac.hear('stop', gone)
  return () => {
    stop()
    void mac.ask('question', false)
  }
}
thisIs({
  ...thisMac,
  askInWindow: () => void mac.ask('open', '/home'),
  over: { isHere: true, stands, lights: (is) => void mac.ask('ring', is, true) },
})
wearSaved()
const engine = makesEngine()
sensesPage(engine, document)
// Whose camera is on. While it's the window's, your key signs over there.
engine.turns.holders.hear(
  () =>
    void mac.ask(
      'windowCamera',
      engine.turns.holders.now().some(({ page }) => page !== document),
    ),
)
mac.hear('inKakite', engine.inWindow.isFront.set)
// Kakite's window is opened from here and not by the main program. Only then may it read what's in this page.
mac.hear('opens', (address) => void window.open(address, 'kakite'))
// It hangs over other people's colours, so it's always the black one, with the edge that shows on black.
document.documentElement.dataset.theme = 'dark'

/** There's nowhere to go in here. Every place is in Kakite's own window. */
const elsewhere = { path: '/home', go: (path: string) => void mac.ask('open', path) }

createRoot(document.getElementById('page')!).render(
  <EngineProvider engine={engine}>
    <WindowProvider {...elsewhere}>
      <Over />
    </WindowProvider>
  </EngineProvider>,
)
