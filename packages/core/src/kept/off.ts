// "Stop": what becomes of something with a time, and the one line that says it.
import { comesOn } from '../when.ts'
import { asGone, asOver, everyOf, isDue, isDueKind } from './due.ts'
import type { Change } from './thing.ts'

/** While it rings, only this time of it is over. When it's quiet they mean all of it. */
export function off(one: Change, now = Date.now()): { change: Change; says: string } {
  if (!isDueKind(one)) return { change: asGone(one), says: 'It won’t come any more.' }
  const again = Boolean(everyOf(one)),
    change = again && !isDue(one, now) ? asGone(one) : asOver(one, now)
  if (again && !change.gone)
    return { change, says: `That’s it for now. It comes again ${comesOn(String(change.body.at), new Date(now))}.` }
  return { change, says: one.kind === 'reminder' ? 'I won’t remind you of it.' : `The ${one.kind} is off.` }
}
