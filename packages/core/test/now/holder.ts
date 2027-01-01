// What the engine would do around `first()`, with a pretend clock: hold the facts and the wants, look when there's news, look again when it said so.
import { emptyHistory, record, type History } from '../../src/now/offers.ts'
import { first, isSame, NO_TURNS, type Turns } from '../../src/now/first.ts'
import { nothing, put, type Facts, type Now } from '../../src/now/now.ts'
import { stillThere, type ForCard, type Want } from '../../src/now/wants.ts'

export const SLOTS = ['camera', 'seen', 'microphone', 'signer', 'voice', 'card', 'small'] as const
export type Slot = (typeof SLOTS)[number]
export type Change = {
  at: number
  slot: Slot
  from?: string | undefined
  to?: string | undefined
  heldMs?: number
  why: string
  now: Now
}

export function makeHolder(at = 0, isKept = true) {
  let now = nothing(at),
    wants: Want[] = [],
    turns: Turns = NO_TURNS,
    over: string[] = [],
    offers: History = emptyHistory('one')
  const count = { news: 0, sameNews: 0, runs: 0, byNews: 0, byClock: 0, answers: 0 },
    changes: Change[] = [],
    runMs: number[] = [],
    looks: ((before: Turns, now: Now, wants: readonly Want[], turns: Turns, over: readonly string[]) => void)[] = []

  function run(clock: number, why: string) {
    now = { ...now, at: clock }
    const before = turns
    count.runs += 1
    const from = performance.now()
    turns = first(now, wants, { turns: before, over, offers })
    runMs.push(performance.now() - from)
    if (!isSame(before, turns)) count.answers += 1
    for (const slot of SLOTS)
      if (before[slot]?.id !== turns[slot]?.id && isKept)
        changes.push({
          at: clock,
          slot,
          from: before[slot]?.id,
          to: turns[slot]?.id,
          ...(before[slot] && { heldMs: clock - before[slot].from }),
          why,
          now,
        })
    for (const look of looks) look(before, now, wants, turns, over)
    // What was dropped or came as words is over. It's forgotten when nobody wants it any more.
    const there = stillThere(now, wants)
    over = [...over, ...turns.gone, ...turns.words].filter((id) => there.has(id))
    const shown = wants.find((one): one is ForCard => one.needs === 'card' && one.id === turns.card?.id)
    if (shown?.offer && before.card?.id !== shown.id) offers = record(offers, shown.offer, 'shown')
  }
  /** Until this moment, every time it asked to look again. */
  function until(clock: number) {
    for (
      let next = turns.lookAgainAt, many = 0;
      next !== undefined && next <= clock;
      next = turns.lookAgainAt, ++many
    ) {
      if (many > 1_000) throw new Error(`It looks again and again at ${next}: ${JSON.stringify(turns)}`)
      count.byClock += 1
      run(next, 'clock')
    }
    now = { ...now, at: clock }
  }
  return {
    until,
    /** All news that comes together is one look. */
    news(clock: number, facts: Partial<Facts>, why = Object.keys(facts).join(), lookedAt = clock) {
      until(clock)
      count.news += 1
      const next = put(now, clock, facts, lookedAt)
      now = next.now
      if (!next.isNews) return void (count.sameNews += 1)
      count.byNews += 1
      run(clock, why)
    },
    want(clock: number, one: Want) {
      until(clock)
      wants = [...wants.filter(({ id }) => id !== one.id), one]
      count.byNews += 1
      run(clock, `wants ${one.id}`)
    },
    change(clock: number, id: string, its: Partial<Want>) {
      if (!wants.some((one) => one.id === id)) return
      until(clock)
      wants = wants.map((one) => (one.id === id ? ({ ...one, ...its } as Want) : one))
      count.byNews += 1
      run(clock, `changes ${id}`)
    },
    done(clock: number, id: string) {
      until(clock)
      // Nobody wanted a sound or a time, so the answer to it is remembered as long as it's there.
      over = [...over, id]
      wants = wants.filter((one) => one.id !== id)
      count.byNews += 1
      run(clock, `done ${id}`)
    },
    closes(clock: number, window: Want['window']) {
      until(clock)
      wants = wants.filter((one) => one.window !== window)
      count.byNews += 1
      run(clock, `closes ${window}`)
    },
    looks,
    get now() {
      return now
    },
    get turns() {
      return turns
    },
    get wants() {
      return wants
    },
    get over() {
      return over
    },
    get offers() {
      return offers
    },
    set offers(its: History) {
      offers = its
    },
    count,
    changes,
    runMs,
  }
}
export type Holder = ReturnType<typeof makeHolder>
