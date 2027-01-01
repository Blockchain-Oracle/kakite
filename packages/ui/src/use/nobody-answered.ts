// "Remind Sam?" They asked something, and for two days nobody has answered. Said once, on one of their devices, as soon as somebody's there and has their hands free.
import { mayRemind } from '@kakite/core/inbox/awaits'
import type { MyCard } from '@kakite/core/kept/kept'
import { newStore } from '@kakite/core/store'
import { useEffect, useEffectEvent, useState } from 'react'
import { zoneHere } from '../engine/told-here.ts'
import { useClock } from './clock.ts'
import { useMayTell } from './may-tell.ts'
import { useCard, useTurns } from './now.ts'
import { useStore } from './store.ts'
import { useThings, useToCards } from './things.ts'

const LOOKS_MS = 60_000,
  /** Three people who never answered aren't three questions in a row. */ REST_MS = 60 * LOOKS_MS

/** `isBusy`: something of theirs stands where it would come. `tells` gets it once. */
export function useNobodyAnswered(isBusy: boolean, tells: (card: MyCard) => void) {
  const { cards } = useThings(),
    toCards = useToCards(),
    isAny = cards.some(({ awaits }) => awaits?.late),
    now = useClock(isAny ? LOOKS_MS : undefined),
    [restsUntil] = useState(() => newStore(0)),
    rests = useStore(restsUntil),
    mayTell = useMayTell(isBusy)
  useTurns()
  const zone = zoneHere(),
    [late] = isAny
      ? cards
          .filter((card) => mayRemind(card, { now, zone }))
          .toSorted((a, b) => Date.parse(a.stoodAt) - Date.parse(b.stoodAt))
      : [],
    stands = useCard(late && mayTell && now >= rests ? { id: `late:${late.id}`, why: 'question' } : undefined)
  const told = useEffectEvent(() => {
    if (!late) return
    tells(late)
    restsUntil.set(now + REST_MS)
    void toCards({ do: 'told', id: late.id }).catch(() => {})
  })
  useEffect(() => {
    if (stands === 'has') told()
  }, [stands])
}
