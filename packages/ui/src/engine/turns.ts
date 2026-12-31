// The one camera. Whatever looks at you goes through here: signing, a talk, the wave, looking whether you're in the picture. So there's never a second one, and everybody knows who has it.
import { checkCamera, waitForWave } from '@kakite/core/signing/looking'
import { newTurn } from '@kakite/core/signing/turn'
import type { TurnOptions } from '@kakite/core/signing/turn-now'
import { newStore } from '@kakite/core/store'
import type { Talk } from '@kakite/core/talk/talk'
import { newHands } from '@kakite/core/talk/your-hands'
import type { Engine } from './engine.ts'
import { newTurnHere } from './turn-here.ts'

type Holder = {
  /** Where it's seen: at the notch, or in Kakite's window. */ page: Document
  /** It only waits. Whoever signs goes before it. */ yields?: () => void
}
type Mine = 'server' | 'signer' | 'camera' | 'hand' | 'uses' | 'page'

export function newTurns(engine: Engine) {
  const holders = newStore<readonly Holder[]>([])
  function takes(holder: Holder) {
    if (!holder.yields) for (const one of holders.now()) one.yields?.()
    holders.set([...holders.now(), holder])
    return () => holders.set(holders.now().filter((one) => one !== holder))
  }
  const yours = () => {
    const { id, hand } = engine.camera.now()
    return { server: engine.signing.lineServer(), signer: engine.me.ways().signer, camera: id, hand }
  }
  return {
    holders,
    takes,
    opens: (page: Document, options: Omit<TurnOptions, Mine>) =>
      newTurn({ ...options, ...yours(), page, uses: () => takes({ page }) }),
    /** For a place on the screen, with everything that has to happen when it goes. */
    here: (its: Parameters<typeof newTurnHere>[1]) => newTurnHere(engine, its),
    /** It stays on, and they hear what you sign. */
    forTalk: (talk: Talk, page: Document) =>
      newHands({
        talk,
        ...yours(),
        page,
        uses: () => takes({ page }),
        readFilm: (clip) => engine.signing.readFilm(clip, { careful: false }),
      }),
    checks: (page: Document, options: Omit<Parameters<typeof checkCamera>[0], 'uses'>) =>
      checkCamera({ ...options, uses: () => takes({ page }) }),
    waits(page: Document, options: Omit<Parameters<typeof waitForWave>[0], 'uses'>) {
      const stop = waitForWave({ ...options, uses: () => takes({ page, yields: () => stop() }) })
      return stop
    },
  }
}
