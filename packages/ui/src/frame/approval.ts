// This window alone can finish an approval. There is no runnable deadline
// on the server while it is reading the film, counting, or holding a sign.
import {
  couldBeSend,
  HOLD_UP_TO_MS,
  LEAVES_AFTER_MS,
  REREAD_WITHIN_MS,
  saidToCard,
  type Card,
  type ToCards,
} from '@kakite/core/cards'
import { useLayoutEffect, useState } from 'react'
import type { Signed } from './signing/signed.ts'

type Revision = Pick<Card, 'id' | 'print' | 'attempt'>
export const revision = ({ id, print, attempt }: Card): Revision => ({ id, print, attempt })
export const selection = (cards: Card[]) => JSON.stringify(cards.map(revision))
type Act = (request: ToCards) => Promise<Card[] | undefined>
type View = {
  status?: string
  reading?: boolean
  pressed?: boolean
  left?: number
  paused?: boolean
  finishing?: boolean
}
type Intent = 'send' | 'drop'
const checking = (intent: Intent) => ({
  status: 'Making sure you said ' + (intent === 'send' ? 'send' : 'delete'),
  reading: true,
})
type Reading = { key: string; intent: Intent; until: number; done: () => void; confirmed?: boolean; pausedAt?: number }
type Countdown = { cards?: Revision[]; remaining: number; last: number; act: Act }
const TICK_MS = 80
// A suspended tab or sleeping computer must never jump to the end of a countdown.
const MAX_GAP_MS = 1_000
const STOPPED = 'Not sent yet'
const awake = () => !document.hidden && navigator.onLine
const unsure = (what: string) => 'I’m not sure you said “' + what + '”.'

export function approval(show: (view: View) => void) {
  let reading: Reading | undefined, count: Countdown | undefined
  let timer: ReturnType<typeof setInterval> | undefined, heldAt: number | undefined
  let lastTick = 0,
    active = false
  // An explicit Send can be waiting for the same card in another tab.
  // It must be cancellable even before the server sees a yes.
  let pressing: { key: string; controller: AbortController } | undefined
  const hands = new Set<object>()
  let question = '',
    accepted = '',
    waitingSince: number | undefined,
    revising = false,
    deciding = false
  const waits = () => question !== '' && question !== accepted && (reading?.intent === 'send' || !!count)
  const pending = () => {
    waitingSince ??= Date.now()
    show({ status: 'Waiting for your answer', paused: true, ...(count && { left: count.remaining }) })
  }
  const clear = () => {
    pressing?.controller.abort()
    pressing = undefined
    reading = count = heldAt = waitingSince = undefined
    clearInterval(timer)
    timer = undefined
  }
  const stop = (status?: string) => {
    const old = count
    clear()
    if (active) show(status ? { status } : {})
    if (old?.cards) void old.act({ do: 'stop', cards: old.cards })
  }
  const cancel = () => {
    if (pressing || reading || count) stop(STOPPED)
  }
  const tick = () => {
    const now = Date.now()
    if (!active || !awake() || now < lastTick || now - lastTick > MAX_GAP_MS) return cancel()
    lastTick = now
    if (heldAt !== undefined && now - heldAt >= HOLD_UP_TO_MS) {
      hands.clear()
      return cancel()
    }
    if (waits() || revising || deciding) {
      if (waitingSince !== undefined && now - waitingSince >= HOLD_UP_TO_MS) return stop(STOPPED)
      if (count) count.last = now
      if (reading) reading.until += Math.max(0, now - (reading.pausedAt ?? now))
      if (reading) reading.pausedAt = now
      pending()
      return
    }
    waitingSince = undefined
    if (reading) {
      delete reading.pausedAt
      if (now >= reading.until) return stop(unsure(reading.intent === 'send' ? 'send' : 'delete'))
      if (reading.confirmed && !hands.size) {
        const { done } = reading
        clear()
        show({})
        done()
      }
      return
    }
    if (!count?.cards) return
    if (!hands.size) count.remaining -= now - count.last
    count.last = now
    if (count.remaining > 0) {
      show({ left: count.remaining, paused: Boolean(hands.size) })
      return
    }
    const { cards, act } = count
    clear()
    // From this instant a missing reply means unknown. Never retry or promise an undo.
    show({ finishing: true })
    void act({ do: 'release', cards }).then((result) => {
      if (!result) void act({ do: 'stop', cards })
      if (active && !reading && !count) show({})
    })
  }
  const watch = () => {
    lastTick = Date.now()
    if (hands.size) heldAt = lastTick
    timer = setInterval(tick, TICK_MS)
  }
  const start = async (which: Card[], old: boolean, act: Act) => {
    if (count) return
    clear()
    if (!active || !awake()) return stop(STOPPED)
    const attempt: Countdown = { remaining: LEAVES_AFTER_MS, last: Date.now(), act }
    count = attempt
    show({ pressed: true })
    watch()
    const answer = await act({ do: 'yes', cards: which.map(revision), old })
    if (!answer) {
      if (count === attempt) stop(STOPPED)
      return
    }
    const cards = answer.map(revision)
    if (attempt !== count || !active || !awake()) {
      if (count === attempt) stop(STOPPED)
      void act({ do: 'stop', cards })
      return
    }
    attempt.cards = cards
    attempt.last = Date.now()
    tick()
  }
  const check = (
    key: string,
    intent: Intent,
    signed: Pick<Signed, 'makeSure'> | (() => Promise<boolean>),
    done: () => void,
  ) => {
    if (count) return
    clear()
    if (!active || !awake()) return stop(STOPPED)
    const what = intent === 'send' ? 'send' : 'delete'
    const mine: Reading = { key, intent, until: Date.now() + REREAD_WITHIN_MS, done }
    reading = mine
    if (waits()) pending()
    else show(checking(intent))
    watch()
    const result =
      typeof signed === 'function'
        ? signed().then((ok) => (ok ? intent : undefined))
        : signed.makeSure().then((words) => saidToCard(words, true))
    void result
      .catch(() => undefined)
      .then((action) => {
        if (reading !== mine) return
        if (action !== intent) {
          stop(action ? 'It wasn’t “' + what + '”. Nothing went.' : unsure(what))
          return
        }
        mine.confirmed = true
        tick()
      })
  }
  // Count each utterance, including overlapping transcripts. A missing
  // result is never a reason to continue. Negative signs win immediately.
  const hold = () => {
    const token = {},
      before = reading ?? count
    if (!hands.size) heldAt = Date.now()
    hands.add(token)
    if (count?.cards) tick()
    return (words?: string) => {
      if (!hands.delete(token)) return
      // "Don't send" can be heard as "I'll send it". A second possible
      // command during the countdown must never silently resume the first.
      if (
        !words ||
        saidToCard(words, true) === 'back' ||
        (before &&
          (before === reading || before === count) &&
          (couldBeSend(words) || saidToCard(words, true) === 'drop'))
      )
        cancel()
      if (!hands.size) {
        if (heldAt !== undefined && Date.now() - heldAt >= HOLD_UP_TO_MS) cancel()
        heldAt = undefined
        if (count) count.last = Date.now()
        if (reading || count) tick()
      }
    }
  }
  // A choice changes a disarmed attempt atomically on the server. A
  // disappearing view can stop that attempt but can never release it.
  const revise = async (
    card: Card,
    save: () => Promise<Card | undefined>,
    done: (fresh: Card) => void,
    selected: Card[],
  ) => {
    if (revising) return
    if (reading?.intent === 'drop') cancel()
    const attempt = count,
      review = reading
    if (card.stands === 'counting' && !attempt?.cards?.some((c) => c.id === card.id && c.attempt === card.attempt))
      return
    revising = true
    try {
      const fresh = await save()
      if (!fresh) {
        cancel()
        return
      }
      if (fresh.stands === 'counting') {
        if (!active || !awake() || !attempt?.cards || attempt !== count) {
          if (attempt) void attempt.act({ do: 'stop', cards: [revision(fresh)] })
          return
        }
        attempt.cards = attempt.cards.map((c) => (c.id === card.id ? revision(fresh) : c))
        attempt.remaining = LEAVES_AFTER_MS
        attempt.last = Date.now()
      }
      if (review?.intent === 'send' && review === reading) {
        review.key = selection(selected.map((c) => (c.id === card.id ? fresh : c)))
        review.done = () => done(fresh)
      }
    } finally {
      revising = false
    }
  }
  return {
    start,
    stop,
    cancel,
    check,
    hold,
    revise,
    async answer(expected: string, work: (signal?: AbortSignal) => Promise<boolean>, pressKey?: string) {
      if (!active || !awake() || !expected || question !== expected || deciding) return false
      const press = pressKey ? { key: pressKey, controller: new AbortController() } : undefined
      if (press) {
        if (count || reading || pressing) return false
        pressing = press
        show({ pressed: true })
        watch()
      }
      if (reading?.intent === 'drop') cancel()
      deciding = true
      try {
        const ok = await work(press?.controller.signal)
        if (press && pressing !== press) return false
        if (!ok) {
          cancel()
          return false
        }
        // Never apply a late response to the next question.
        if (question === expected) accepted = expected
        return active && awake()
      } catch {
        if (!press || pressing === press) cancel()
        return false
      } finally {
        if (press && pressing === press) {
          clear()
          show({})
        }
        deciding = false
        if (count) count.last = Date.now()
      }
    },
    owns: (card: Card) => Boolean(count?.cards?.some((c) => c.id === card.id && c.attempt === card.attempt)),
    gate(key: string) {
      if (key === question) return
      if (question && !accepted && !revising && !deciding && waits()) cancel()
      question = key
      accepted = ''
      if (!key && count) count.last = Date.now()
      if (waits()) pending()
      else if (reading && !revising) show(checking(reading.intent))
    },
    busy: () => Boolean(pressing || reading || count),
    sync(key: string, cards: Card[]) {
      if (pressing && pressing.key !== key) cancel()
      if (revising || deciding) return
      if (reading && reading.key !== key) stop()
      if (
        count?.cards?.some(
          ({ id, attempt, print }) =>
            !cards.some(
              (c) =>
                c.id === id &&
                c.print === print &&
                (c.attempt < attempt || (c.attempt === attempt && c.stands === 'counting')),
            ),
        )
      )
        cancel()
    },
    mount() {
      active = true
      const hidden = () => {
        if (document.hidden) cancel()
      }
      document.addEventListener('visibilitychange', hidden)
      document.addEventListener('freeze', cancel)
      window.addEventListener('pagehide', cancel)
      window.addEventListener('offline', cancel)
      return () => {
        active = false
        hands.clear()
        stop()
        document.removeEventListener('visibilitychange', hidden)
        document.removeEventListener('freeze', cancel)
        window.removeEventListener('pagehide', cancel)
        window.removeEventListener('offline', cancel)
      }
    },
  }
}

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
