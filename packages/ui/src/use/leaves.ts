// The five seconds before something goes out, for the card that shows them.
import { type Card } from '@kakite/core/cards/card'
import { useLayoutEffect, useState } from 'react'
import { approval, type View } from '../engine/leaves.ts'

export function useApproval(cards: Card[], key: string, question: string) {
  const [view, show] = useState<View>({})
  const [control] = useState(() => approval(show))
  useLayoutEffect(() => control.mount(), [control])
  useLayoutEffect(() => {
    control.gate(question)
    control.sync(key, cards)
  }, [cards, control, key, question])
  return { view, ...control }
}
