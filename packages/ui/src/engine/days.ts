// What's in their calendar, for “What do I have tomorrow?”
import type { DayAsks } from '@kakite/core/day/answer'
import { wholeDay, type Asked } from '@kakite/core/day/asked'
import type { Days, Event } from '@kakite/core/day/event'
import { namedFrom } from '@kakite/core/day/named'
import { isKind } from '@kakite/core/kept/kept'
import { zoneHere } from './told-here.ts'
import { ask } from './ask.ts'
import type { Engine } from './engine.ts'
import { newLooks, WITHIN_MS, type Looks } from './looks.ts'

/** “What's next?” isn't about next month. */
const NEXT_MS = 14 * 86_400_000
export type DayLooks = Looks<Event> & {
  asks: DayAsks
  when?: Asked | undefined
  /** That's the “now” it was about. */ askedAt: number
}

export function newDays(engine: Engine) {
  const { lookIn, whoAsks } = newLooks<Event>(engine)
  return {
    look(asks: DayAsks, when: Asked | undefined, where: readonly string[]): DayLooks {
      const now = Date.now(),
        { from, until } = when ? wholeDay(when.day, zoneHere()) : { from: now, until: now + NEXT_MS },
        // Without them it's their address that stands there.
        names = engine.things
          .now()
          .then((all) => namedFrom(all.filter(isKind('person'))))
          .catch(() => namedFrom([]))
      return {
        ...lookIn(
          where,
          async (at) => {
            const body = { at, from: new Date(from).toISOString(), until: new Date(until).toISOString() },
              [{ events, partial }, named] = await Promise.all([
                whoAsks().then((as) =>
                  ask<Days>('/api/apps/calendar', { method: 'POST', as, body, within: WITHIN_MS }),
                ),
                names,
              ])
            return { found: events.map(named), partial }
          },
          (all) => all,
        ),
        asks,
        when,
        askedAt: now,
      }
    },
  }
}
