// What signing back needs from our server, and what this device remembers about it: a phone and a computer aren't the same size.
import { SHORT_WITHIN_MS, type Shortened, type ToShorten } from '@kakite/core/signing/shorter'
import { newRemembers } from '../engine/remembers.ts'
import { ask } from './ask.ts'
import type { Engine } from '../engine/engine.ts'

/** A little longer than the server gives itself, so its own answer comes first. */
const ON_THE_WAY_MS = 5_000
export const shorten = async (engine: Engine, asked: ToShorten) =>
  ask<Shortened>('/api/signing/short', {
    method: 'POST',
    as: await engine.signing.myself(),
    body: asked,
    within: SHORT_WITHIN_MS + ON_THE_WAY_MS,
  })

export type Size = 'small' | 'middle' | 'big'
export type Side = 'left' | 'right'
/** From the right and the bottom, in points, when they were dragged. Without it they stand on their side. */
type At = { right: number; bottom: number }
export type Stands = {
  size: Size
  side?: Side
  /** Somewhere else while they're in a call: faces and slides are there. */ inCall?: At
} & Partial<At>
const NAME = 'kakite-signer',
  USUAL: Stands = { size: 'middle' }
export const stands = newRemembers(engine, NAME, USUAL)
/** Where they stand now. Put on a side, they're no longer where they were dragged to. */
export function setStands(to: Partial<Stands> | Side) {
  const { size, inCall } = stands.now()
  if (typeof to === 'string') stands.set({ size, side: to, ...(inCall && { inCall }) })
  else stands.change(to)
}
export const useStands = () => useStore(stands)
