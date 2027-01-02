// "Shall I sign it, and talk for you?" Once for each meeting and each thing that plays. What they said to it stands there a few seconds longer, with what can still be done about it.
import type { AsksToSign } from '@kakite/core/now/wants'
import { newStore } from '@kakite/core/store'
import type { Engine } from './engine.ts'

/** `not now`: only this one, so "Never in Zoom" stands beside it. `never` and `always` can be taken back. */
export type Said = 'not now' | 'never' | 'always'

export function newMayISign(engine: Engine) {
  const said = newStore<{ of: AsksToSign; is: Said } | undefined>(undefined)
  return {
    said,
    /** That one is answered, so nobody asks it again. */
    answers(of: AsksToSign, is?: Said) {
      engine.first.done(of.id)
      said.set(is && { of, is })
    },
    forget: () => said.set(undefined),
  }
}
