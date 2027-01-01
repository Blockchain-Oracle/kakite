// Who goes first, kept up to date. Every fact comes in through `put`, whoever would like the camera, the signer or the card says so with `want`, and one timer waits for the next moment that matters.
// What's decided, and why, is in core/now/first.ts. Here nothing is.
import { first, isSame, NO_TURNS, type Turns } from '@kakite/core/now/first'
import { nothing, put as putIn, type Facts, type Id, type Now } from '@kakite/core/now/now'
import { stillThere, type Want } from '@kakite/core/now/wants'
import { newStore } from '@kakite/core/store'
import type { Engine } from './engine.ts'

/** A timer can't wait longer than this. Then it looks, and waits again. */
const LONGEST_MS = 2 ** 31 - 1
/** Somebody's turn can change a fact, and that can change a turn. It never goes round more often than this. */
const MOST_ROUNDS = 50

/** `since` is now, if nobody says anything else. */
export type Wanted = Want extends infer One
  ? One extends Want
    ? Omit<One, 'since'> & { since?: number }
    : never
  : never
/** What can change about it while it's wanted. */
type Changes = Want extends infer One ? (One extends Want ? Partial<Omit<One, 'id' | 'needs'>> : never) : never
export type Stands = 'has' | 'small' | 'waits' | 'words' | 'gone'

export function newFirst(engine: Engine) {
  /** As far as anybody knows. `at` is only the last time something was news. */
  const facts = newStore<Now>(nothing(0)),
    turns = newStore<Turns>(NO_TURNS),
    /** What came as words or went. It doesn't come back by itself. */ over = new Map<Id, 'words' | 'gone'>()
  let wants: readonly Want[] = [],
    later: ReturnType<typeof setTimeout> | undefined,
    isLooking = false,
    isAsked = false

  function look() {
    isAsked = true
    if (isLooking) return
    isLooking = true
    for (let round = 0; isAsked; round += 1) {
      isAsked = false
      if (round === MOST_ROUNDS) {
        console.error('who goes first changes its mind for ever', turns.now())
        break
      }
      once()
    }
    isLooking = false
  }
  function once() {
    clearTimeout(later)
    const at = Date.now(),
      now = { ...facts.now(), at },
      next = first(now, wants, { turns: turns.now(), over: [...over.keys()], offers: engine.offers.history() }),
      there = stillThere(now, wants)
    for (const id of next.words) over.set(id, 'words')
    for (const id of next.gone) over.set(id, 'gone')
    for (const id of over.keys()) if (!there.has(id)) over.delete(id)
    if (next.lookAgainAt !== undefined)
      later = setTimeout(look, Math.min(Math.max(next.lookAgainAt - at, 0), LONGEST_MS))
    if (!isSame(turns.now(), next)) turns.set(next)
  }

  /** News. `lookedAt`: when it was so. A slow look never overwrites something newer. */
  function put(news: Partial<Facts>, lookedAt?: number) {
    const { now, isNews } = putIn(facts.now(), Date.now(), news, lookedAt)
    if (!isNews) return
    facts.set(now)
    look()
  }
  function want(wanted: Wanted) {
    const one = { since: Date.now(), ...wanted } as Want
    wants = [...wants.filter(({ id }) => id !== one.id), one]
    look()
    return {
      change(its: Changes) {
        const was = wants.find(({ id }) => id === one.id)
        if (!was || Object.entries(its).every(([name, value]) => was[name as keyof Want] === value)) return
        wants = wants.map((its_) => (its_ === was ? ({ ...was, ...its } as Want) : its_))
        look()
      },
      done: () => done(one.id),
    }
  }
  /** They've answered it, or nobody wants it any more. */
  function done(id: Id) {
    // Nobody asked for a sound or a time, so what they said to it is kept for as long as it's there.
    over.set(id, 'gone')
    wants = wants.filter((one) => one.id !== id)
    look()
  }
  const stands = (id: Id): Stands => {
    const { card, small, camera, seen, microphone, signer, voice } = turns.now()
    if ([card, camera, seen, microphone, signer, voice].some((one) => one?.id === id)) return 'has'
    return small?.id === id ? 'small' : (over.get(id) ?? 'waits')
  }

  engine.whileOn(() => {
    facts.set({ ...facts.now(), at: Date.now(), handsSince: Date.now() })
    look()
    return () => clearTimeout(later)
  })
  return {
    facts,
    turns,
    put,
    want,
    done,
    stands,
    /** That page is gone, and everything it wanted. */
    closes(window: Want['window']) {
      if (!wants.some((one) => one.window === window)) return
      wants = wants.filter((one) => one.window !== window)
      look()
    },
  }
}
