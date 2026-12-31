// Your camera, as this device remembers it. A phone and a computer have different ones, and a phone is often in the hand you'd sign with.
import { LEADS_BEFORE_ASKING } from '@kakite/core/signing/numbers'
import type { Side } from '@kakite/core/signing/watching'
import { newRemembers } from './remembers.ts'
import type { Engine } from './engine.ts'

export type Camera = {
  /** They read what happens to their video, and said yes. */ yes: boolean
  id?: string
  /** One that was this computer's camera before. */ phone?: { room: string; name: string }
  /** It waits for a wave. Off until they switch it on. */ waves?: boolean
  /** Starts nobody asked for: the day, and how many. */ mistakes?: { day: string; count: number }
  /** The hand they sign with, once they've said so. */ hand?: Side
  /** Turns after each other with the left hand, while they haven't. */ lefts?: number
  /** It asked, and never asks again. */ asked?: true
}

export function newCamera(engine: Engine) {
  const its = newRemembers<Camera>(engine, 'kakite-camera', { yes: false })
  return {
    ...its,
    /** What was seen of their hands in one turn. */
    signedWith(hand: Side | undefined) {
      const { hand: said, asked, lefts = 0 } = its.now()
      if (!said && !asked && hand) its.change({ lefts: hand === 'left' ? lefts + 1 : 0 })
    },
    asksHand() {
      const { hand, asked, lefts = 0 } = its.now()
      return !hand && !asked && lefts >= LEADS_BEFORE_ASKING
    },
  }
}
