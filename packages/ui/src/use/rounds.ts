// One question that went to several people: which ones lie there, and the moment everybody has answered. Told once, on one of their devices, and only when what they said has been read, so nobody looks at an empty card.
import { isNew, isToTell, lies, roundsIn, type Round } from '@kakite/core/inbox/round'
import type { Thread } from '@kakite/core/inbox/thread'
import type { MyCard } from '@kakite/core/kept/kept'
import { newStore } from '@kakite/core/store'
import { useEffect, useEffectEvent, useState } from 'react'
import type { Looks, Now } from '../engine/looks.ts'
import { useClock } from './clock.ts'
import { useMayTell } from './may-tell.ts'
import { useCard, useTurns } from './now.ts'
import { useEngine } from './provider.tsx'
import { useStore } from './store.ts'
import { useThings, useToCards } from './things.ts'

export type MyRound = Round<MyCard>
const LOOKS_MS = 30_000,
  /** An app that takes longer than that says what it has to say on the card. */ READS_MS = 6_000,
  NOT_READ = newStore<Now<Thread>>({ places: [], found: [] })

export const useRounds = (): MyRound[] => roundsIn(useThings().cards)
export function useLyingRounds() {
  const all = useRounds(),
    now = useClock(all.length ? LOOKS_MS : undefined)
  return {
    lying: all.filter((one) => lies(one, now)),
    /** Somebody has just been asked, or has just answered. */ fresh: all.filter((one) => isNew(one, now)),
  }
}
/** What they've written, as it stands in those apps now. */
export function useReadsAnswers() {
  const { inbox } = useEngine()
  return ({ asked }: MyRound) =>
    inbox.openAll(asked.flatMap(({ awaits }) => (awaits?.came ? [{ at: awaits.at, thread: awaits.thread }] : [])))
}

/** `isBusy`: something of theirs stands where it would come. `tells` gets it once. */
export function useEverybodyAnswered(isBusy: boolean, tells: (round: MyRound, its: Looks<Thread>) => void) {
  const toCards = useToCards(),
    reads = useReadsAnswers(),
    mayTell = useMayTell(isBusy),
    [last] = useState(() => newStore<{ id: string; its: Looks<Thread>; isLate?: true } | undefined>(undefined)),
    read = useStore(last)
  useTurns()
  const round = useRounds().find(isToTell),
    id = round && mayTell ? `round:${round.id}` : undefined,
    { places } = useStore(read?.its.now ?? NOT_READ),
    isRead = read !== undefined && read.id === id && (read.isLate || places.every(({ is }) => is !== 'looks')),
    stands = useCard(id && isRead ? { id, why: 'finished' } : undefined)
  const begins = useEffectEvent(() => {
      if (round && id && last.now()?.id !== id) last.set({ id, its: reads(round) })
    }),
    told = useEffectEvent(() => {
      if (!round || !read) return
      tells(round, read.its)
      void toCards({ do: 'round', ids: round.asked.map((one) => one.id), is: 'seen' }).catch(() => {})
    })
  useEffect(() => {
    if (!id) return
    begins()
    const timer = setTimeout(() => {
      const now = last.now()
      if (now?.id === id) last.set({ ...now, isLate: true })
    }, READS_MS)
    return () => clearTimeout(timer)
  }, [id, last])
  useEffect(() => {
    if (stands === 'has') told()
  }, [stands])
}
