// One Kakite. Whatever goes on when a screen closes lives in here: who you are, your things, the camera, the talk, the signer.
// The notch, the window and a web page only show it. It's made inside a page and never at the top of a file, because our server draws pages for many people at once.
import { newStore, type Store } from '@kakite/core/store'
import type { QueryClient } from '@tanstack/react-query'
import { keepsCopy, newAsks } from './copy.ts'
import { newMe } from './me.ts'
import { newSigning } from './signing.ts'
import { newCamera } from './camera.ts'

export type Engine = {
  /** Everything our server was asked, and what it said. */
  asks: QueryClient
  /** What this device had kept is there again. Before that nothing is asked, or an empty answer would stand over it. */
  isReady: Store<boolean>
  /** Who's here. */ me: ReturnType<typeof newMe>
  /** For its parts: this runs as long as Kakite is on, and what comes back stops it. */
  whileOn: (runs: () => () => void) => void
  camera: ReturnType<typeof newCamera>
  signing: ReturnType<typeof newSigning>
  /** From here on it's alive. What comes back ends it. */
  begin: () => () => void
}

export function newEngine(): Engine {
  const engine = {} as Engine
  engine.asks = newAsks()
  engine.isReady = newStore(false)
  const running: (() => () => void)[] = [() => keepsCopy(engine.asks, () => engine.isReady.set(true))]
  engine.whileOn = (runs) => void running.push(runs)
  // Each part holds on to the engine and asks it for the others, so none of them has to come first.
  engine.me = newMe(engine)
  engine.camera = newCamera(engine)
  engine.signing = newSigning(engine)
  engine.begin = () => {
    const ends = running.map((runs) => runs())
    return () => {
      for (const end of ends) end()
    }
  }
  return engine
}
