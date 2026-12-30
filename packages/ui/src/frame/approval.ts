// This window alone can finish an approval. There is no runnable deadline
// on the server while it is reading the film, counting, or holding a sign.
import { couldBeSend, HOLD_UP_TO_MS, LEAVES_AFTER_MS, REREAD_WITHIN_MS, saidToCard, type Card, type ToCards } from '@kakite/core/cards'
import { useLayoutEffect, useState } from 'react'
import type { Signed } from './signing.tsx'

type Revision = Pick<Card, 'id' | 'print' | 'attempt'>
export const revision = ({ id, print, attempt }: Card): Revision => ({ id, print, attempt })
export const selection = (cards: Card[]) => JSON.stringify(cards.map(revision))
type Act = (request: ToCards) => Promise<Card[] | undefined>
type View = { status?: string; reading?: boolean; pressed?: boolean; left?: number; paused?: boolean; finishing?: boolean }
type Intent = 'send' | 'drop'
type Reading = { key: string; intent: Intent; until: number; done: () => void; confirmed?: boolean }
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
  let lastTick = 0, active = false
  const hands = new Set<object>()
  const clear = () => {
    reading = count = heldAt = undefined
    clearInterval(timer)
    timer = undefined
  }
  const stop = (status?: string) => {
    const old = count
    clear()
    if (active) show(status ? { status } : {})
    if (old?.cards) void old.act({ do: 'stop', cards: old.cards })
  }
  const cancel = () => { if (reading || count) stop(STOPPED) }
  const tick = () => {
    const now = Date.now()
    if (!active || !awake() || now < lastTick || now - lastTick > MAX_GAP_MS) return cancel()
    lastTick = now
    if (heldAt !== undefined && now - heldAt >= HOLD_UP_TO_MS) {
      hands.clear()
      return cancel()
    }
    if (reading) {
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
    void act({ do: 'release', cards }).then(result => {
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
    if (!answer) { if (count === attempt) stop(STOPPED); return }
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
  const check = (key: string, intent: Intent, signed: Pick<Signed, 'makeSure'> | (() => Promise<boolean>), done: () => void) => {
    if (count) return
    clear()
    if (!active || !awake()) return stop(STOPPED)
    const what = intent === 'send' ? 'send' : 'delete'
    const mine: Reading = { key, intent, until: Date.now() + REREAD_WITHIN_MS, done }
    reading = mine
    show({ status: 'Making sure you said ' + what, reading: true })
    watch()
    const result = typeof signed === 'function'
      ? signed().then(ok => ok ? intent : undefined)
      : signed.makeSure().then(words => saidToCard(words, true))
    void result.catch(() => undefined).then(action => {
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
    const token = {}, before = reading ?? count
    if (!hands.size) heldAt = Date.now()
    hands.add(token)
    if (count?.cards) tick()
    return (words?: string) => {
      if (!hands.delete(token)) return
      // "Don't send" can be heard as "I'll send it". A second possible
      // command during the countdown must never silently resume the first.
      if (!words || saidToCard(words, true) === 'back' ||
        (before && (before === reading || before === count) && (couldBeSend(words) || saidToCard(words, true) === 'drop'))) cancel()
      if (!hands.size) {
        if (heldAt !== undefined && Date.now() - heldAt >= HOLD_UP_TO_MS) cancel()
        heldAt = undefined
        if (count) count.last = Date.now()
        if (reading || count) tick()
      }
    }
  }
  return {
    start, stop, cancel, check, hold,
    busy: () => Boolean(reading || count),
    sync(key: string, cards: Card[]) {
      if (reading && reading.key !== key) stop()
      if (count?.cards?.some(({ id, attempt, print }) => !cards.some(c => c.id === id && c.print === print &&
        (c.attempt < attempt || (c.attempt === attempt && c.stands === 'counting'))))) cancel()
    },
    mount() {
      active = true
      const hidden = () => { if (document.hidden) cancel() }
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

export function useApproval(cards: Card[], key: string) {
  const [view, show] = useState<View>({})
  const [control] = useState(() => approval(show))
  useLayoutEffect(() => control.mount(), [control])
  useLayoutEffect(() => control.sync(key, cards), [cards, control, key])
  return { view, ...control }
}
