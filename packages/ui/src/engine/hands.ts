// Your hands in the talk that's going on. The camera belongs to the talk and to no page: it stays on whatever you look at, and goes when the talk is over, when you turn it off, or when there were no hands for a while (rule 39).
import { newStore } from '@kakite/core/store'
import { TALK } from '@kakite/core/talk/numbers'
import type { Talk } from '@kakite/core/talk/talk'
import type { newHands } from '@kakite/core/talk/your-hands'
import type { Engine } from './engine.ts'

export type Hands = ReturnType<typeof newHands>
/** `said`: you turned it off, or never on. `no hands`: nobody signed for a while. */
export type WhyOff = 'said' | 'no hands'
type Here = { talk: Talk; hands?: Hands; off?: WhyOff }
export const never = () => () => {}

export function newHandsHere(engine: Engine) {
  const here = newStore<Here | undefined>(undefined)
  let goesLater: ReturnType<typeof setTimeout> | undefined, stopsLooking: (() => void) | undefined

  /** `isOn`: you've begun it to sign. Only listening never opens a camera (rule 38). */
  function beginHands(talk: Talk, isOn: boolean) {
    endHands()
    here.set({ talk, off: 'said' })
    if (isOn) turnHands(true)
    const stop = talk.listen(() => {
      if (talk.now.phase !== 'over') return
      stop()
      if (here.now()?.talk === talk) endHands()
    })
  }
  function closes(its: Here) {
    clearTimeout(goesLater)
    stopsLooking?.()
    stopsLooking = undefined
    if (!its.hands) return
    its.hands.close()
    void engine.signing.lookAtLeft()
  }
  /** `false`: there's no camera to turn on, or nobody has said yes to it. */
  function turnHands(isOn: boolean, why: WhyOff = 'said') {
    const its = here.now()
    if (!its) return false
    if (isOn && its.hands) return true
    closes(its)
    if (!isOn || !engine.camera.now().yes) {
      here.set({ talk: its.talk, off: why })
      if (why === 'no hands') engine.whoGets.happens({ is: 'not now' })
      return false
    }
    const hands = engine.turns.forTalk(its.talk, document)
    here.set({ talk: its.talk, hands })
    hands.begin()
    looks(hands)
    return true
  }
  function waitsAgain() {
    clearTimeout(goesLater)
    goesLater = setTimeout(() => turnHands(false, 'no hands'), TALK.noHandsMs)
  }
  /** Every time your hands come up, or something of yours is read or said, it starts again. */
  function looks(hands: Hands) {
    let wasUp = false
    /** Somewhere else nobody sees that you've begun. As soon as a word is read they hear it, and a hand that only scratches says nothing. */
    const asksToWait = () => {
      const { talk } = here.now() ?? {},
        { gets } = engine.whoGets
      if (talk && hands.now.turn.words && engine.room.here.now().app && gets.now().to === 'people') talk.oneMoment()
    }
    waitsAgain()
    stopsLooking = hands.listen(() => {
      const isUp = hands.now.turn.begun || hands.now.isReading
      if (hands.now.turn.begun) asksToWait()
      if (isUp && !wasUp) engine.whoGets.happens({ is: 'hands up' })
      if (isUp) clearTimeout(goesLater)
      else if (wasUp) {
        waitsAgain()
        engine.whoGets.settles()
      }
      wasUp = isUp
    })
  }
  function endHands() {
    const its = here.now()
    if (!its) return
    closes(its)
    here.set(undefined)
  }

  return { here, begin: beginHands, turn: turnHands, end: endHands }
}
