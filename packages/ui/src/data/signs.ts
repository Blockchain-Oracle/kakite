// What signing back needs from our server, and what this device remembers about it: a phone and a computer aren't the same size.
import { SHORT_WITHIN_MS, type Shortened, type ToShorten } from '@kakite/core/signing/shorter'
import type { QueryClient } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { ask } from './ask.ts'
import { myself } from './signing.ts'

/** A little longer than the server gives itself, so its own answer comes first. */
const ON_THE_WAY_MS = 5_000
export const shorten = async (client: QueryClient, asked: ToShorten) =>
  ask<Shortened>('/api/signing/short', {
    method: 'POST',
    as: await myself(client),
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
let now: Stands | undefined
const hearing = new Set<() => void>()
function saved(): Stands {
  try {
    return { ...USUAL, ...JSON.parse(localStorage.getItem(NAME) ?? '{}') }
  } catch {
    return USUAL
  }
}
const standsNow = () => (now ??= saved())
export function setStands(to: Partial<Stands> | Side) {
  const { size, inCall } = standsNow()
  now = typeof to === 'string' ? { size, side: to, ...(inCall && { inCall }) } : { ...standsNow(), ...to }
  try {
    localStorage.setItem(NAME, JSON.stringify(now))
  } catch {
    /* a private window: it holds until the page closes */
  }
  hearing.forEach((tell) => tell())
}
const hear = (tell: () => void) => {
  hearing.add(tell)
  return () => {
    hearing.delete(tell)
  }
}
export const useStands = () => useSyncExternalStore(hear, standsNow, () => USUAL)
