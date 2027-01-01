// Somebody wrote about a time, and their calendar knows what's on that day. Without a calendar, or when it doesn't answer, there's nothing to say about it, unless Kakite put something in there itself.
import { besideLetter, unknownDay, type Beside } from '@kakite/core/day/beside-letter'
import { besideEntered, dayOfStep, withoutIt } from '@kakite/core/day/entered'
import { timeIn } from '@kakite/core/day/in-letter'
import { besideMoved, dayOfMoved, type Moved } from '@kakite/core/day/moved'
import { askedSays } from '@kakite/core/day/says'
import type { Thread } from '@kakite/core/inbox/thread'
import { lastOf, wordsIn } from '@kakite/core/inbox/who-wrote'
import type { Step } from '@kakite/core/kept/job'
import { useQueries } from '@tanstack/react-query'
import { useState } from 'react'
import { zoneHere } from '../engine/told-here.ts'
import { calendarsOf } from './calendar.ts'
import { useMe } from './me.ts'
import { useEngine } from './provider.tsx'
import { useThings } from './things.ts'

/** What all of their calendars say about a day, as far as they've answered. */
function useRead(day: string | undefined) {
  const engine = useEngine(),
    { apps } = useThings(),
    person = useMe().data?.person,
    calendars = day && person ? calendarsOf(apps, person) : [],
    all = useQueries({
      queries: calendars.map(({ id, n }) => engine.questions.day(person!.id, n, id, day!)),
    })
  return { calendars, came: all.flatMap(({ data }) => data ?? []), isLooking: all.some(({ isPending }) => isPending) }
}

export type DayOf = Beside & { app: string; isLooking?: true }

/** `thread`: the letter it's about. `step`: what was put in there, and may be out of it again. */
export function useDayOf(thread: Thread | undefined, step: Step | undefined): DayOf | undefined {
  const [now] = useState(() => Date.now()),
    zone = zoneHere(),
    last = thread && lastOf(thread),
    // What they wrote themselves and nobody answered isn't about being free.
    asked =
      thread && last && !last.isMine
        ? timeIn(
            { words: wordsIn(thread), about: thread.about, at: last.at, isLater: thread.said.length > 1 },
            { now, zone },
          )
        : undefined,
    isIn = step?.stands === 'done',
    day = (isIn && dayOfStep(step, zone)) || asked?.day,
    { calendars, came, isLooking } = useRead(day)
  if (!day || !calendars.length) return undefined
  const app = (isIn && step.logo) || calendars[0]!.app
  // What went in there is certain, and nobody waits for the rest of that day to see it.
  if (isIn && (came.length || isLooking))
    return {
      ...besideEntered(
        step,
        came.flatMap((one) => one.events),
        { now, zone },
      ),
      app,
    }
  if (!asked) return undefined
  if (isLooking) {
    const about = askedSays(asked, { now, zone })
    return { about, told: about, strip: unknownDay(asked, zone), app, isLooking: true }
  }
  if (!came.length) return undefined
  const isSure = came.length === calendars.length && came.every(({ partial }) => !partial),
    read = came.flatMap((one) => one.events),
    events = step?.stands === 'undone' ? withoutIt(read, step) : read
  return { ...besideLetter(asked, events, { now, zone, isSure }), app }
}

/** The day it's on now, with the rest of that day around it. No strip when their calendar can't be read. */
export function useDayMoved(
  moved: Moved,
  isBack: boolean,
): Pick<Beside, 'about' | 'told'> & { strip?: Beside['strip'] } {
  const [now] = useState(() => Date.now()),
    zone = zoneHere(),
    { came, isLooking } = useRead(dayOfMoved(moved, zone, isBack)),
    { about, told, strip } = besideMoved(
      moved,
      came.flatMap(({ events }) => events),
      { now, zone },
      isBack,
    )
  return { about, told, ...((came.length > 0 || isLooking) && { strip }) }
}
