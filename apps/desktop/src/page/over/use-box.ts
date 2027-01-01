// "Send", and the words are already in the box they're in. Says whether somebody else has to think about it.
import type { ToSendThere } from '@kakite/ui/engine/box'
import { InTheBox } from '@kakite/ui/moments/in-the-box'
import { useEngine } from '@kakite/ui/use/provider'
import { createElement } from 'react'
import type { Shape } from './use-shape.ts'

const SAYS_WHAT_MS = 2_400

export function useBox({ show, roundRef, hang, next, line }: Shape) {
  const { box } = useEngine()
  return async (words: string, asked: ToSendThere): Promise<boolean> => {
    const mine = show({ is: 'writing', words }),
      found = await box.ready(asked),
      isWanted = mine === roundRef.current
    if (!found) return !isWanted
    if (found === 'nothing') {
      if (isWanted) line('Send what?', { lasts: SAYS_WHAT_MS })
    } else if (isWanted)
      hang(createElement(InTheBox, { key: found.card, first: found.card, done: next }), undefined, found.card)
    else box.leave(found.card)
    return true
  }
}
