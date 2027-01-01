// What's in their calendar, for “What do I have tomorrow?”
import type { DayAsks } from '@kakite/core/day/answer'
import { wholeDay, type Asked, type Span } from '@kakite/core/day/asked'
import type { Days, Event } from '@kakite/core/day/event'
import { INVITES_MS, invitesIn } from '@kakite/core/day/invite'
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
  /** One calendar of theirs, with the names of whoever they know. */
  async function read(at: string, { from, until }: Span, gone?: AbortSignal): Promise<Days> {
    const body = { at, from: new Date(from).toISOString(), until: new Date(until).toISOString() },
      as = await whoAsks(),
      [its, named] = await Promise.all([
        ask<Days>('/api/apps/calendar', { method: 'POST', as, body, within: WITHIN_MS, ...(gone && { gone }) }),
        // Without them it's their address that stands there.
        engine.things
          .now()
          .then((all) => namedFrom(all.filter(isKind('person'))))
          .catch(() => namedFrom([])),
      ])
    return { ...its, events: its.events.map(named) }
  }
  return {
    /** A day in one of their calendars. */
    of: (at: string, day: string, gone?: AbortSignal) => read(at, wholeDay(day, zoneHere()), gone),
    /** What they're asked to come to and haven't answered. A calendar is only ever read for a month, so that's asked twice. */
    async invites(at: string) {
      const now = Date.now(),
        half = now + INVITES_MS / 2,
        both = await Promise.all([
          read(at, { from: now, until: half }),
          read(at, { from: half, until: now + INVITES_MS }),
        ])
      return {
        threads: invitesIn(
          both.flatMap(({ events }) => events),
          { now, zone: zoneHere() },
        ),
        ...(both.some(({ partial }) => partial) && { partial: true as const }),
      }
    },
    look(asks: DayAsks, when: Asked | undefined, where: readonly string[]): DayLooks {
      const now = Date.now(),
        span = when ? wholeDay(when.day, zoneHere()) : { from: now, until: now + NEXT_MS }
      return {
        ...lookIn(
          where,
          async (at) => {
            const { events: found, partial } = await read(at, span)
            return { found, partial }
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
