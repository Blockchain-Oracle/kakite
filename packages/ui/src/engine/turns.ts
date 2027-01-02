// The one camera. Whatever looks at you goes through here: signing, a talk, the wave, looking whether you're in the picture. So there's never a second one, and everybody knows who has it.
import { TIMES } from '@kakite/core/now/first'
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
  const holders = newStore<readonly Holder[]>([]),
    /** Whose hands are up right now. */ up = new Set<object>(),
    /** What's being read right now: it may be the answer. */ reads = new Set<object>()
  /** For everybody who'd like to come up on the screen. */
  const tells = () =>
    engine.first.put({
      hands: up.size || reads.size ? 'up' : holders.now().some((one) => !one.yields) ? 'down' : 'away',
    })
  function takes(holder: Holder) {
    if (!holder.yields) for (const one of holders.now()) one.yields?.()
    holders.set([...holders.now(), holder])
    tells()
    return () => {
      holders.set(holders.now().filter((one) => one !== holder))
      tells()
    }
  }
  /** Something they signed is read until what comes back is called. Nobody waits longer for it than for a whole sentence. */
  function reading() {
    const its = {},
      done = () => {
        clearTimeout(late)
        if (reads.delete(its)) tells()
      },
      late = setTimeout(done, TIMES.sentence)
    reads.add(its)
    tells()
    return done
  }
  /** Follows one camera: whether its hands are up, and whether it still reads. */
  function follows(listen: (hear: () => void) => () => void, now: () => { isUp: boolean; isReading: boolean }) {
    const its = {}
    let read: (() => void) | undefined
    const look = () => {
      const { isUp, isReading } = now()
      if (isUp) up.add(its)
      else up.delete(its)
      if (isReading) read ??= reading()
      else {
        read?.()
        read = undefined
      }
      tells()
    }
    const stop = listen(look)
    return () => {
      stop()
      up.delete(its)
      read?.()
      tells()
    }
  }
  const yours = () => {
    const { id, hand } = engine.camera.now()
    return { server: engine.signing.lineServer(), signer: engine.me.ways().signer, camera: id, hand }
  }
  return {
    holders,
    takes,
    reading,
    opens(page: Document, options: Omit<TurnOptions, Mine>) {
      let stop: (() => void) | undefined
      const turn = newTurn({
          ...options,
          ...yours(),
          page,
          // The same turn can be put away and opened again. Then somebody has to hear from it again, too.
          uses: () => {
            stop ??= follows(turn.listen, () => ({ isUp: turn.now.begun, isReading: turn.now.phase === 'reading' }))
            return takes({ page })
          },
        }),
        { discard } = turn
      // Nobody hears from it any more after that.
      turn.discard = () => {
        discard()
        stop?.()
        stop = undefined
      }
      return turn
    },
    /** For a place on the screen, with everything that has to happen when it goes. */
    here: (its: Parameters<typeof newTurnHere>[1]) => newTurnHere(engine, its),
    /** It stays on, and they hear what you sign. */
    forTalk(talk: Talk, page: Document) {
      const hands = newHands({
        talk,
        ...yours(),
        page,
        uses: () => takes({ page }),
        readFilm: (clip) => engine.signing.readFilm(clip, { careful: false }),
        takes: engine.whoGets.takesOf(talk),
        isTheirs: () => engine.whoGets.gets.now().to === 'people',
      })
      follows(hands.listen, () => ({ isUp: hands.now.turn.begun, isReading: hands.now.isReading }))
      return hands
    },
    checks: (page: Document, options: Omit<Parameters<typeof checkCamera>[0], 'uses'>) =>
      checkCamera({ ...options, uses: () => takes({ page }) }),
    waits(page: Document, options: Omit<Parameters<typeof waitForWave>[0], 'uses'>) {
      const stop = waitForWave({ ...options, uses: () => takes({ page, yields: () => stop() }) })
      return stop
    },
  }
}
