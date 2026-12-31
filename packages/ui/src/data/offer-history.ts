// Stored on this computer. The only place identifiers are keys from the
// app catalogue. No account, host, URL, window title, words or key events.
import { examples } from '@kakite/core/app-offers'
import {
  decide,
  emptyHistory,
  enabled,
  newDay,
  record,
  type Conditions,
  type History,
  type Offer,
  type Outcome,
} from '@kakite/core/offers'
import { useSyncExternalStore } from 'react'
import { readLocal, suggestionsAllowed, writeLocal } from './local.ts'

const key = 'kakite-offers',
  before = 'kakite-typing-offer'
let fallback: History | undefined
const numberOf = (n: unknown) => (typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : 0)
export function historyHere() {
  const today = new Date().toDateString()
  if (fallback) return newDay(fallback, today)
  const counts = emptyHistory(today)
  try {
    const saved = readLocal(key)
    const data = JSON.parse(saved ?? readLocal(before) ?? 'null')
    if (data?.day === today) counts.shown = numberOf(data.shown)
    for (const kind of ['app', 'screen', 'typing', 'finished'] as const) {
      const tally = data?.hints?.[kind] ?? (kind === 'typing' && !saved ? data : undefined)
      if (tally)
        counts.hints[kind] = { ignored: numberOf(tally.ignored), used: numberOf(tally.used), off: tally.off === true }
    }
    for (const list of ['apps', 'muted'] as const)
      if (Array.isArray(data?.[list]))
        counts[list] = data[list].filter((id: unknown) => typeof id === 'string' && Object.hasOwn(examples, id))
  } catch {
    /* Unknown data has no authority to start anything. */
  }
  return counts
}
export function noteOffer(item: Offer, outcome: Outcome) {
  const next = record(historyHere(), item, outcome)
  const text = JSON.stringify(next)
  writeLocal(key, text)
  fallback = readLocal(key) === text ? undefined : next
  if (!fallback)
    try {
      localStorage.removeItem(before)
    } catch {
      /* the new key takes precedence */
    }
  changed.forEach((tell) => tell())
}
const changed = new Set<() => void>()
const listen = (tell: () => void) => {
  const other = (event: StorageEvent) => {
    if (event.key === null || event.key === key) tell()
  }
  changed.add(tell)
  addEventListener('storage', other)
  return () => {
    changed.delete(tell)
    removeEventListener('storage', other)
  }
}
/** Whether they still want this kind, here or in another window. */
export const useMayOffer = (kind: Parameters<typeof enabled>[1]) =>
  useSyncExternalStore(
    listen,
    () => enabled(historyHere(), kind),
    () => false,
  )
/** Which one may come up now. Nothing is counted yet: that's for when somebody can have read it. */
export const choose = <T extends Offer>(events: readonly T[], state: Omit<Conditions, 'suggestions'> = {}) =>
  decide(events, { ...state, suggestions: suggestionsAllowed() }, historyHere())
export function present<T extends Offer>(events: readonly T[], state: Omit<Conditions, 'suggestions'> = {}) {
  const item = choose(events, state)
  if (item) noteOffer(item, 'shown')
  return item
}
