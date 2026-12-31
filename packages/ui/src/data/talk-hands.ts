// Your hands in the talk that's going on. The camera belongs to the talk and to no page: it begins with it, stays on whatever they look at, and goes when the talk is over.
import type { Talk } from '@kakite/core/talk/talk'
import { newHands, type HandsNow } from '@kakite/core/talk/your-hands'
import { useSyncExternalStore } from 'react'
import { shared } from './shared.ts'
import { cameraNow, lineServer, lookAtLeft, readFilm } from './signing.ts'
import type { Engine } from '../engine/engine.ts'

export type Hands = ReturnType<typeof newHands>
type Here = { talk: Talk; hands?: Hands; /** They said it themselves: not in this talk. */ isOff?: boolean }
const here = shared<Here | undefined>(undefined)

/** Nobody signs before their yes, so without it there's a talk and no camera. */
export function beginHands(engine: Engine, talk: Talk) {
  endHands(engine)
  here.set({ talk })
  turnHands(engine, true)
  const stop = talk.listen(() => {
    if (talk.now.phase !== 'over') return
    stop()
    if (here.now()?.talk === talk) endHands(engine)
  })
}
export function turnHands(engine: Engine, isOn: boolean) {
  const its = here.now()
  if (!its) return
  its.hands?.close()
  const { yes, id, hand } = cameraNow()
  if (!isOn || !yes) {
    here.set({ talk: its.talk, ...(!isOn && { isOff: true }) })
    if (its.hands) void lookAtLeft(engine)
    return
  }
  const hands = newHands({
    talk: its.talk,
    server: lineServer(engine),
    signer: engine.me.ways().signer,
    camera: id,
    hand,
    readFilm: (clip) => readFilm(engine, clip, { careful: false }),
  })
  here.set({ talk: its.talk, hands })
  hands.begin()
}
export function endHands(engine: Engine) {
  const its = here.now()
  if (!its) return
  its.hands?.close()
  here.set(undefined)
  if (its.hands) void lookAtLeft(engine)
}
/** They sign something that's for Kakite and not for whoever is there. One camera can't do both, so it's lent out for that long. */
export function lendsCamera() {
  const { hands } = here.now() ?? {}
  hands?.close()
  return () => {
    if (hands && here.now()?.hands === hands) hands.begin()
  }
}

export const useHands = () => here.useNow()
const never = () => () => {}
export const useHandsNow = (hands: Hands | undefined): HandsNow | undefined =>
  useSyncExternalStore(
    hands?.listen ?? never,
    () => hands?.now,
    () => undefined,
  )
