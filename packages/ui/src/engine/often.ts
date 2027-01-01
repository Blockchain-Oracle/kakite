// "Shorter", for the third time in two weeks: that's how they like it. Only this device counts, and only how often. The words aren't there.
import { tellFact } from '@kakite/core/memory/keeping'
import { OFTEN, OFTEN_WITHIN_MS, wishIn } from '@kakite/core/memory/told'
import { bareName, type Body, type Change } from '@kakite/core/kept/thing'

const NAME = 'kakite-wishes-often'
type Counted = Record<
  string,
  { id: string; at: number[]; /** They took the line back. It isn't learned a second time by itself. */ isOver?: true }
>
const counted = (): Counted => {
  try {
    return JSON.parse(localStorage.getItem(NAME) ?? '{}') as Counted
  } catch {
    return {}
  }
}
const keep = (now: Counted) => {
  try {
    localStorage.setItem(NAME, JSON.stringify(now))
  } catch {
    /* a private window: then it's never the third time */
  }
}

/** `all`: what's remembered. Gives back the line, once it's a habit. */
export function wishedAgain(all: readonly Change[], said: string): Change | undefined {
  const wish = wishIn(said)
  if (!wish) return undefined
  const now = Date.now(),
    before = counted(),
    was = before[wish.topic],
    had = was?.id === wish.id ? was : { id: wish.id, at: [] },
    at = [...had.at.filter((one) => now - one < OFTEN_WITHIN_MS), now].slice(-OFTEN)
  keep({ ...before, [wish.topic]: { ...had, at } })
  if (
    at.length < OFTEN ||
    had.isOver ||
    all.some(({ kind, words, gone }) => kind === 'fact' && !gone && bareName(words) === bareName(wish.line))
  )
    return undefined
  return tellFact(
    all,
    { words: wish.line, topic: wish.topic, isHow: true },
    { at: new Date(now).toISOString(), by: 'often' },
  )
}
export function notAgain(changes: readonly Change[]) {
  const topics = changes.flatMap(({ kind, body }) => (kind === 'fact' && (body as Body<'fact'>).topic) || [])
  if (topics.length)
    keep(
      Object.fromEntries(
        Object.entries(counted()).map(([topic, its]) => [
          topic,
          topics.includes(topic) ? { ...its, at: [], isOver: true as const } : its,
        ]),
      ),
    )
}
/** Somebody else sits here now. */
export const forgetOften = () => {
  try {
    localStorage.removeItem(NAME)
  } catch {
    /* nothing was kept */
  }
}
