// What Kakite may offer by itself, and what became of the offers before. It's kept on this computer and nowhere else.
// The only thing in there that names something is an app from our own list. No account, address, window, word or key.
import { examples } from '@kakite/core/app-offers'
import {
  decide,
  emptyHistory,
  newDay,
  record,
  type Conditions,
  type History,
  type Offer,
  type Outcome,
} from '@kakite/core/offers'
import { newStore } from '@kakite/core/store'
import type { Engine } from './engine.ts'
import { readLocal, writeLocal } from './local.ts'

const MAY = 'kakite-suggestions',
  HISTORY = 'kakite-offers',
  /** Before there were several kinds, only the hint while typing was counted. */ BEFORE = 'kakite-typing-offer'
type May = 'yes' | 'no' | undefined
const asMay = (kept: string | null): May => (kept === 'yes' || kept === 'no' ? kept : undefined)
const numberOf = (n: unknown) => (typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : 0)
const today = () => new Date().toDateString()

function savedHistory(): History {
  const counts = emptyHistory(today())
  try {
    const saved = readLocal(HISTORY),
      data = JSON.parse(saved ?? readLocal(BEFORE) ?? 'null')
    if (data?.day === counts.day) counts.shown = numberOf(data.shown)
    for (const kind of ['app', 'screen', 'typing', 'finished'] as const) {
      const tally = data?.hints?.[kind] ?? (kind === 'typing' && !saved ? data : undefined)
      if (tally)
        counts.hints[kind] = { ignored: numberOf(tally.ignored), used: numberOf(tally.used), off: tally.off === true }
    }
    for (const list of ['apps', 'muted'] as const)
      if (Array.isArray(data?.[list]))
        counts[list] = data[list].filter((id: unknown) => typeof id === 'string' && Object.hasOwn(examples, id))
  } catch {
    /* Something nobody wrote like that has no say in what's offered. */
  }
  return counts
}

export function newOffers(engine: Engine) {
  /** Until this device is asked, nothing is offered. */
  const may = newStore<May>('no'),
    counted = newStore<History>(emptyHistory(''))
  const look = () => {
    may.set(asMay(readLocal(MAY)))
    counted.set(savedHistory())
  }
  engine.whileOn(() => {
    look()
    const elsewhere = ({ key }: StorageEvent) => {
      if (key === null || key === MAY || key === HISTORY) look()
    }
    addEventListener('storage', elsewhere)
    return () => removeEventListener('storage', elsewhere)
  })
  const history = () => newDay(counted.now(), today())
  function note(item: Offer, outcome: Outcome) {
    const next = record(history(), item, outcome)
    counted.set(next)
    writeLocal(HISTORY, JSON.stringify(next))
  }
  /** Which one may come up now. Nothing is counted yet: that's for when somebody can have read it. */
  const choose = <T extends Offer>(events: readonly T[], state: Omit<Conditions, 'suggestions'> = {}) =>
    decide(events, { ...state, suggestions: may.now() !== 'no' }, history())
  return {
    /** What they said to "May I offer things?". Nothing yet, and hints inside Kakite are fine, but nothing that has to look at another app. */
    may,
    counted,
    history,
    turn(isOn: boolean) {
      const to = isOn ? 'yes' : 'no'
      may.set(to)
      writeLocal(MAY, to)
    },
    note,
    choose,
    present<T extends Offer>(events: readonly T[], state: Omit<Conditions, 'suggestions'> = {}) {
      const item = choose(events, state)
      if (item) note(item, 'shown')
      return item
    },
  }
}
