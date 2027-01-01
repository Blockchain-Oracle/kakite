// On the Mac there's one camera, and it's at the notch. When Kakite's own window is in front, what you sign is for what stands in there: the window says here who takes it.
import { newStore } from '@kakite/core/store'
import type { Desk, Destination } from './signed.ts'

type Takes = Pick<Desk, 'pin' | 'hands'> & {
  /** They'd rather type, and there's a place for that in the window. */ type: () => void
}
type AtNotch = {
  /** They sign right now, or it's being read. */ isBusy: boolean
  close: () => void
}

export function newInWindow() {
  const isFront = newStore(false),
    /** The camera at the notch, while it's on. */ camera = newStore<AtNotch | undefined>(undefined)
  let takes: Takes | undefined
  return {
    isFront,
    camera,
    /** As long as what comes back isn't called, the window takes what's signed while it's in front. */
    takes({ pin, ...rest }: Takes) {
      // Closed before the words came: then they aren't for it any more, and they're kept on Home.
      const still =
          (deliver: Destination): Destination =>
          (words, signed) =>
            takes === its && deliver(words, signed),
        its: Takes = {
          ...rest,
          pin() {
            const to = pin()
            return typeof to === 'function' ? still(to) : { ...to, deliver: still(to.deliver) }
          },
        }
      takes = its
      return () => {
        if (takes === its) takes = undefined
      }
    },
    /** Who takes it right now. Nobody: then it's for the app they're in. */
    now: () => (isFront.now() ? takes : undefined),
  }
}
