// Somebody wrote about a time, and their calendar knows what's on that day. Without a calendar, or when it doesn't answer, there's nothing to say about it.
import { besideLetter, unknownDay, type Beside } from '@kakite/core/day/beside-letter'
import { timeIn } from '@kakite/core/day/in-letter'
import { askedSays } from '@kakite/core/day/says'
import type { Thread } from '@kakite/core/inbox/thread'
import { lastOf, wordsIn } from '@kakite/core/inbox/who-wrote'
import { useQueries } from '@tanstack/react-query'
import { useState } from 'react'
import { zoneHere } from '../engine/told-here.ts'
import { calendarsOf } from './calendar.ts'
import { useMe } from './me.ts'
import { useEngine } from './provider.tsx'
import { useThings } from './things.ts'

export type DayOf = Beside & { app: string; isLooking?: true }

export function useDayOf(thread: Thread): DayOf | undefined {
  const engine = useEngine(),
    { apps } = useThings(),
    person = useMe().data?.person,
    [now] = useState(() => Date.now()),
    zone = zoneHere(),
    last = lastOf(thread),
    // What they wrote themselves and nobody answered isn't about being free.
    asked = last.isMine
      ? undefined
      : timeIn(
          { words: wordsIn(thread), about: thread.about, at: last.at, isLater: thread.said.length > 1 },
          { now, zone },
        ),
    calendars = asked && person ? calendarsOf(apps, person) : [],
    all = useQueries({
      queries: calendars.map(({ id, n }) => engine.questions.day(person!.id, n, id, asked!.day)),
    }),
    came = all.flatMap(({ data }) => data ?? [])
  if (!asked || !calendars.length) return undefined
  const { app } = calendars[0]!
  if (all.some(({ isPending }) => isPending)) {
    const about = askedSays(asked, { now, zone })
    return { about, told: about, strip: unknownDay(asked, zone), app, isLooking: true }
  }
  if (!came.length) return undefined
  const isSure = came.length === calendars.length && came.every(({ partial }) => !partial),
    events = came.flatMap((one) => one.events)
  return { ...besideLetter(asked, events, { now, zone, isSure }), app }
}
