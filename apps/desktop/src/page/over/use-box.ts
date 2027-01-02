// "Send", and the words are already in the box they're in. Says whether somebody else has to think about it.
import type { ToSendThere } from '@kakite/ui/engine/box'
import { InTheBox } from '@kakite/ui/moments/in-the-box'
import { useEngine } from '@kakite/ui/use/provider'
import { useStore } from '@kakite/ui/use/store'
import { useThings } from '@kakite/ui/use/things'
import { createElement } from 'react'
import type { Shape } from './use-shape.ts'

const SAYS_WHAT_MS = 2_400

/** The card for words that lie in the app in front of them, and only wait for "send". The box itself shows it. */
export function useLies() {
  const id = useStore(useEngine().box.lies),
    { cards } = useThings()
  return cards.find((card) => card.id === id && card.stands === 'waiting')
}

/** `refuse`: something in it is still open, so it doesn't go. */
export function useBox({ show, roundRef, hang, next, line }: Shape, refuse: () => void) {
  const { box } = useEngine()
  return async (words: string, asked: ToSendThere): Promise<boolean> => {
    const mine = show({ is: 'writing', words }),
      found = await box.ready(asked),
      isWanted = mine === roundRef.current
    if (!found) return !isWanted
    if (found === 'nothing') {
      if (isWanted) line('Send what?', { lasts: SAYS_WHAT_MS })
    } else if (found === 'gap') {
      if (isWanted) refuse()
    } else if (isWanted)
      hang(createElement(InTheBox, { key: found.card, first: found.card, done: next }), undefined, found.card)
    else box.leave(found.card)
    return true
  }
}
