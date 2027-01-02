// Several cards of one job with one yes: which of them it's for, its five seconds, and what signing does meanwhile. How they stand there is somebody else's: one under the other, or as one letter to all of them.
import { gapsIn, isGoing, isOld, isOver, isWaiting } from '@kakite/core/cards/card'
import { howItGoes, isOnlyPressed, isSend, SENDS, whyNot } from '@kakite/core/cards/says'
import type { MyCard } from '@kakite/core/kept/kept'
import { useEffect, useState } from 'react'
import { selection } from '../engine/leaves.ts'
import { useInFront, useSaysHow, type InFront } from '../frame/shape-context.ts'
import { useLeft, useMe } from '../use/me.ts'
import { useEngine } from '../use/provider.tsx'
import { CHANGED } from '../use/signer.ts'
import { RESTS_MS, useCardClock, useCardKeys, useDoes } from './use-card.tsx'

type How = {
  /** It's one letter to all of them, so nobody can be left out of it by a tick, and the bin takes all of it. */
  isOne?: boolean
  /** They're typing in it. Gives back how it is once that's saved, or nothing when it couldn't be. */
  keep?: (() => Promise<MyCard[] | undefined>) | undefined
  /** What they typed here themselves, and that needs no second look. */ mine?: string | undefined
  /** What else the sentences they sign now can be for. */ card?: InFront['card'] | undefined
  /** Something in it is open. So it doesn't go, and what they sign may be the answer to that. */
  open?: { refuse: () => void; heard: NonNullable<InFront['heard']> } | undefined
}

export function useSeveral(cards: MyCard[], { isOne = false, mine, keep, card, open }: How = {}) {
  const counting = cards.filter(({ stands }) => stands === 'counting'),
    now = useCardClock(cards.some(isGoing))
  // Only exclusions survive opening one member and coming back. Neither
  // the yes nor its countdown can be reconstructed from this session key.
  const engine = useEngine(),
    group = cards[0]!.group ?? cards[0]!.id
  const excluded = ['excluded', useLeft(), useMe().data?.person?.id, group] as const
  const [left, changeOff] = useState(() => engine.asks.getQueryData<string[]>(excluded) ?? []),
    off = isOne ? [] : left
  const turn = (id: string) => {
    const list = off.includes(id) ? off.filter((one) => one !== id) : [...off, id]
    approval.stop()
    engine.asks.setQueryData(excluded, list)
    changeOff(list)
  }
  const waits = cards.filter(isWaiting),
    picked = waits.filter((one) => !off.includes(one.id) && !gapsIn(one).length)
  const key = keep ? '' : selection(picked),
    does = useDoes(cards, key, picked),
    { view, approval } = does
  const prints = selection(waits),
    [saw, setSaw] = useState(prints),
    [rests, setRests] = useState(false)
  if (saw !== prints) {
    setSaw(prints)
    setRests(waits.some(({ words }) => words !== mine))
  }
  useEffect(() => {
    if (!rests) return
    const timer = setTimeout(() => setRests(false), RESTS_MS)
    return () => clearTimeout(timer)
  }, [rests])
  const yes = (which = picked) => {
    if (which.length && !rests && !does.busy)
      void does.yes(which, does.isFromBefore || which.some((one) => isOld(one, now)))
  }
  /** What the word "send" covers, signed or typed. The others wait for the button. */
  const letters = picked.filter(isSend)
  const isGoingOut = cards.some(isGoing),
    isAsked = waits.length > 0 && !counting.length && !keep,
    [first = waits[0]] = picked,
    doesWhat = picked.every((one) => one.does === first?.does) ? (first?.does ?? SENDS) : 'Do all'
  const canUndo = counting.some((c) => c.until === undefined || c.until > now) && !view.finishing
  const press = async () => {
    if (rests || does.busy) return
    if (open && !keep) return open.refuse()
    const its = keep ? await keep() : picked
    if (its?.length && !its.some((one) => gapsIn(one).length)) void does.pressed(its, () => yes(its))
  }
  useCardKeys(
    canUndo || Boolean(view.reading || view.paused || view.pressed),
    () => void does.back(),
    isAsked && picked.length ? () => void press() : undefined,
  )
  useSaysHow(isAsked && doesWhat === SENDS)
  useInFront({
    hands: does.hands,
    ...(isAsked && {
      confirm(intent, signed) {
        if (intent === 'drop') {
          if (isOne) approval.check(key, intent, signed, () => void does.drop(...waits))
          else does.hold()
          return
        }
        if (open) return open.refuse()
        if (!rests && !does.busy && letters.length) approval.check(key, intent, signed, () => yes(letters))
      },
    }),
    ...(isAsked && first && { nods: (isSigned: boolean) => approval.stop(howItGoes(first, isSigned)) }),
    said(what) {
      if (what === 'hold') {
        does.hold()
        return undefined
      }
      if (what === 'back' && (canUndo || approval.busy())) {
        void does.back()
        return ''
      }
      if (keep && what === 'send') {
        void press()
        return ''
      }
      if (!isAsked || (what === 'back' && isGoingOut)) return whyNot(cards)
      if (what === 'back') return 'Nothing’s going out.'
      if (what === 'drop' && isOne) {
        void does.drop(...waits)
        return ''
      }
      if (what === 'drop') return 'Open the one you mean first.'
      if (rests) return CHANGED
      if (open) {
        open.refuse()
        return ''
      }
      yes(letters)
      return letters.length
        ? ''
        : first && picked.length
          ? isOnlyPressed({ does: doesWhat })
          : 'You’ve ticked none of them.'
    },
    ...(isAsked && open && { heard: open.heard }),
    ...(cards.every(isOver) && { over: true }),
    ...((canUndo || view.reading || view.paused || view.pressed) && { counts: true }),
    ...(isAsked && { seen: key }),
    ...(isAsked && letters.length > 0 && { sends: selection(letters) }),
    ...(isAsked && card && { card }),
    ...does.decide(),
  })
  return {
    does,
    now,
    off,
    turn,
    waits,
    picked,
    rests,
    isAsked,
    canUndo,
    doesWhat,
    press: () => void press(),
    state: canUndo
      ? view.paused
        ? (view.status ?? 'Waiting for you')
        : view.left
          ? 'Sending'
          : 'Waiting for confirmation'
      : view.status,
  }
}
