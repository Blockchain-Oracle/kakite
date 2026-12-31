// Your hands in the talk that's going on. The camera belongs to the talk and to no page: it begins with it, stays on whatever they look at, and goes when the talk is over.
import { newStore } from '@kakite/core/store'
import type { Talk } from '@kakite/core/talk/talk'
import { newHands } from '@kakite/core/talk/your-hands'
import type { Engine } from './engine.ts'

export type Hands = ReturnType<typeof newHands>
type Here = { talk: Talk; hands?: Hands; /** They said it themselves: not in this talk. */ isOff?: boolean }
export const never = () => () => {}

export function newHandsHere(engine: Engine) {
  const here = newStore<Here | undefined>(undefined)

  /** Nobody signs before their yes, so without it there's a talk and no camera. */
  function beginHands(talk: Talk) {
    endHands()
    here.set({ talk })
    turnHands(true)
    const stop = talk.listen(() => {
      if (talk.now.phase !== 'over') return
      stop()
      if (here.now()?.talk === talk) endHands()
    })
  }
  function turnHands(isOn: boolean) {
    const its = here.now()
    if (!its) return
    its.hands?.close()
    const { yes, id, hand } = engine.camera.now()
    if (!isOn || !yes) {
      here.set({ talk: its.talk, ...(!isOn && { isOff: true }) })
      if (its.hands) void engine.signing.lookAtLeft()
      return
    }
    const hands = newHands({
      talk: its.talk,
      server: engine.signing.lineServer(),
      signer: engine.me.ways().signer,
      camera: id,
      hand,
      readFilm: (clip) => engine.signing.readFilm(clip, { careful: false }),
    })
    here.set({ talk: its.talk, hands })
    hands.begin()
  }
  function endHands() {
    const its = here.now()
    if (!its) return
    its.hands?.close()
    here.set(undefined)
    if (its.hands) void engine.signing.lookAtLeft()
  }
  /** They sign something that's for Kakite and not for whoever is there. One camera can't do both, so it's lent out for that long. */
  function lendsCamera() {
    const { hands } = here.now() ?? {}
    hands?.close()
    return () => {
      if (hands && here.now()?.hands === hands) hands.begin()
    }
  }

  return { here, begin: beginHands, turn: turnHands, end: endHands, lends: lendsCamera }
}
