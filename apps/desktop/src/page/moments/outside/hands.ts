// Whoever looks for hands in the picture, pretended: the app asks as always, and hears what the moment says is there.
import type { Answer, Order } from '@kakite/core/signing/hands.worker'
import type { Point } from '@kakite/core/signing/watching'

export type HandsAre = 'down' | 'up' | 'still' | 'near' | 'dark' | 'covered' | 'two people'

const POINTS = 21,
  FACE = { x: 0.5, y: 0.3, width: 0.16, turned: 0.05 }
/** An open hand, with its wrist at the bottom. `moved` lets it go to and fro as a signing hand does. */
const hand = (x: number, y: number, size: number): Point[] =>
  Array.from({ length: POINTS }, (_, i) => {
    const finger = Math.floor((i - 1) / 4),
      along = i ? ((i - 1) % 4) + 1 : 0
    return { x: x + (i ? (finger - 2) * size * 0.18 : 0), y: y - along * size * 0.25 }
  })
const MOVES_BY = 0.09

export function pretendHands(first: HandsAre) {
  let are = first
  class Finder extends EventTarget {
    constructor() {
      super()
      this.says({ now: 'ready' })
    }
    says(answer: Answer) {
      setTimeout(() => this.dispatchEvent(new MessageEvent('message', { data: answer })))
    }
    postMessage(order: Order) {
      if ('files' in order) return
      order.picture.close()
      if (order.find === 'faces') return this.says({ now: 'faces', faces: this.faces() })
      const beat = performance.now() / 180,
        moved = are === 'up' ? MOVES_BY : 0,
        isUp = are === 'up' || are === 'still'
      this.says({
        now: 'hands',
        dark: are === 'dark',
        covered: are === 'covered',
        whose: isUp ? ['left', 'right'] : [],
        hands: isUp
          ? [
              hand(0.36 + Math.sin(beat) * moved, 0.62 + Math.cos(beat) * moved, 0.2),
              hand(0.64 - Math.sin(beat) * moved, 0.62 + Math.sin(beat) * moved, 0.2),
            ]
          : [],
      })
    }
    faces() {
      if (are === 'covered') return []
      if (are === 'near') return [{ ...FACE, width: 0.52 }]
      if (are === 'two people')
        return [
          { ...FACE, x: 0.3 },
          { ...FACE, x: 0.72 },
        ]
      return [FACE]
    }
    terminate() {}
  }
  const Real = window.Worker
  window.Worker = new Proxy(Real, {
    construct: (_, [address, how]: [string | URL, WorkerOptions?]) =>
      how?.name === 'hands' ? (new Finder() as unknown as Worker) : new Real(address, how),
  })
  return (next: HandsAre) => {
    are = next
  }
}
