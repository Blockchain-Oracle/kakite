// Somebody wrote about a time, and their calendar knows what's on that day. Without a calendar, or when it doesn't answer, there's nothing to say about it, unless Kakite put something in there itself.
import { besideLetter, unknownDay, type Beside } from '@kakite/core/day/beside-letter'
import { besideOther, besideYes, besideInvite, dayOfInvite, otherSays, otherTime } from '@kakite/core/day/beside-invite'
import { SAID_TO_IT } from '@kakite/core/day/invite-answers'
import type { Event } from '@kakite/core/day/event'
import { besideEntered, dayOfStep, withoutIt } from '@kakite/core/day/entered'
import { timeIn } from '@kakite/core/day/in-letter'
import { besideMoved, dayOfMoved, type Moved } from '@kakite/core/day/moved'
import { askedSays } from '@kakite/core/day/says'
import type { Thread } from '@kakite/core/inbox/thread'
import { lastOf, wordsIn } from '@kakite/core/inbox/who-wrote'
import type { Step } from '@kakite/core/kept/job'
import { useQueries } from '@tanstack/react-query'
import type { At } from '@kakite/core/deeds/deed'
import { isMail, usable } from '@kakite/core/apps/app'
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

export type DayOf = Beside & { app: string; isLooking?: true; /** What they could ask for instead. */ other?: string }

/** With a yes it lies there. With another time of theirs, that one does. */
function besideSaid(event: Event, said: string | undefined, events: readonly Event[], here: At & { isSure: boolean }) {
  const time = otherTime(event, events, here),
    other = otherSays(time, here.zone)
  return {
    ...(said === SAID_TO_IT.yes
      ? besideYes(event, events, here)
      : time && said === other
        ? besideOther(event, time, events, here)
        : besideInvite(event, events, here)),
    other,
  }
}

/** `thread`: the letter it's about. `step`: what was put in there, and may be out of it again. `said`: their answer to it. */
export function useDayOf(thread: Thread | undefined, step: Step | undefined, said?: string): DayOf | undefined {
  const [now] = useState(() => Date.now()),
    zone = zoneHere(),
    last = thread && lastOf(thread),
    event = thread?.invites,
    // What they wrote themselves and nobody answered isn't about being free.
    asked =
      thread && last && !last.isMine && !event
        ? timeIn(
            { words: wordsIn(thread), about: thread.about, at: last.at, isLater: thread.said.length > 1 },
            { now, zone },
          )
        : undefined,
    isIn = step?.stands === 'done',
    day = (isIn && dayOfStep(step, zone)) || (event ? dayOfInvite(event, zone) : asked?.day),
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
  // It lies in that calendar, so the time it says is certain, and only the rest of that day is still asked.
  if (event) {
    const isSure = !isLooking && came.length === calendars.length && came.every(({ partial }) => !partial),
      events = came.flatMap((one) => one.events)
    return { ...besideSaid(event, said, events, { now, zone, isSure }), app, ...(isLooking && { isLooking }) }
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

/** The words that ask for another time. Nothing when there's no mailbox they could go out of: a calendar has no place for them. */
export function useOtherTime(thread: Thread | undefined): string | undefined {
  const invite = thread?.invites,
    its = useDayOf(invite && thread, undefined),
    { apps } = useThings(),
    others = useMe().data?.person?.ways.apps.others
  return invite?.from?.address &&
    apps.some((app) => isMail(app.app) && usable(app) && (app.may.others ?? others) !== 'never')
    ? its?.other
    : undefined
}
