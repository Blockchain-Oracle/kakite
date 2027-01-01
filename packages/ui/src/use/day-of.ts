// Somebody wrote about a time, and their calendar knows what's on that day. Without a calendar, or when it doesn't answer, there's nothing to say about it, unless Kakite put something in there itself.
import { besideLetter, unknownDay, type Beside } from '@kakite/core/day/beside-letter'
import { besideOther, besideYes, besideInvite, dayOfInvite, otherSays, otherTime } from '@kakite/core/day/beside-invite'
import { SAID_TO_IT } from '@kakite/core/day/invite-answers'
import type { Days, Event } from '@kakite/core/day/event'
import { eventsIn } from '@kakite/core/day/free'
import { besideEntered, dayOfStep, withoutIt } from '@kakite/core/day/entered'
import { wholeDay, type Span } from '@kakite/core/day/asked'
import { besideTime, dayOfTime } from '@kakite/core/day/beside-time'
import { timeIn } from '@kakite/core/day/in-letter'
import { besideMoved, dayOfMoved, type Moved } from '@kakite/core/day/moved'
import { askedSays } from '@kakite/core/day/says'
import { timeSays } from '@kakite/core/day/together'
import type { Thread } from '@kakite/core/inbox/thread'
import { lastOf, wordsIn } from '@kakite/core/inbox/who-wrote'
import type { Step } from '@kakite/core/kept/job'
import { useQueries } from '@tanstack/react-query'
import type { At } from '@kakite/core/deeds/deed'
import { isMail, usable } from '@kakite/core/apps/app'
import { useState } from 'react'
import type { Now } from '../engine/looks.ts'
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

/** They've just seen what's on that day, so nobody waits for it again. `at`: when it was read. */
export function useKnowsDay() {
  const engine = useEngine(),
    { apps } = useThings(),
    person = useMe().data?.person
  return (day: string, { places, found }: Now<Event>, at: number) => {
    const zone = zoneHere(),
      whole = wholeDay(day, zone)
    if (!person) return
    for (const { id, n } of calendarsOf(apps, person)) {
      const place = places.find((one) => one.at === id)
      if (place?.is !== 'there' && place?.is !== 'partly') continue
      const its: Days = {
        events: eventsIn(
          found.filter((event) => event.at === id),
          whole,
          zone,
        ),
        ...(place.is === 'partly' && { partial: true }),
      }
      engine.asks.setQueryData(engine.questions.day(person.id, n, id, day).queryKey, its, { updatedAt: at })
    }
  }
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

/** `thread`: the letter it's about. `step`: what was put in there, and may be out of it again. `said`: their answer to it. `time`: what their own words ask somebody for. */
export function useDayOf(
  thread: Thread | undefined,
  step: Step | undefined,
  said?: string,
  time?: Span,
): DayOf | undefined {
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
    day =
      (isIn && dayOfStep(step, zone)) || (event ? dayOfInvite(event, zone) : time ? dayOfTime(time, zone) : asked?.day),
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
  if (time) {
    if (!isLooking && !came.length) return undefined
    const isSure = !isLooking && came.length === calendars.length && came.every(({ partial }) => !partial),
      its = besideTime(
        time,
        came.flatMap((one) => one.events),
        { now, zone, isSure },
      )
    // Nothing is said about it before all of them have answered.
    return { ...its, app, ...(isLooking && { about: timeSays(time.from, { now, zone }), isLooking }) }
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
