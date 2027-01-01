// What they had put into their calendar along with an answer: it stands in the strip under whatever it's about, as long as it's in there.
import type { At } from '../deeds/deed.ts'
import type { Thread } from '../inbox/thread.ts'
import type { Job, Step } from '../kept/job.ts'
import { dayThere } from '../zones.ts'
import type { Span } from './asked.ts'
import type { Beside } from './beside-letter.ts'
import { CALENDARS, type Event } from './event.ts'
import { usuallyMs } from './how-long.ts'
import { clockOf, thingsIn } from './says.ts'
import { rowOf } from './rows.ts'
import { fitsIn, stripOf } from './strip.ts'

const isEntry = ({ logo, looks, card }: Step) => !looks && !card && CALENDARS.some((one) => one === logo)
export type Entered = { job: string; step: Step }
/** A letter that's open, or one thing they asked for. */
export type About = { thread: Pick<Thread, 'at' | 'id'> } | { job: string }
const isAbout = (about: About, { id, letter }: Job) =>
  'job' in about ? id === about.job : letter?.at === about.thread.at && letter.thread === about.thread.id
/** The newest one. `done`: it's in there. `undone`: it was. Anything else went wrong. */
export function enteredFor(about: About, jobs: readonly Job[]): Entered | undefined {
  const all = jobs.filter((job) => isAbout(about, job)).toSorted((a, b) => b.madeAt.localeCompare(a.madeAt))
  for (const job of all) {
    // What was in there before, and only got another time, has a strip of its own.
    const step = job.steps.findLast((one) => isEntry(one) && !one.moved && one.stands !== 'doing')
    if (step) return { job: job.id, step }
  }
  return undefined
}
/** It was only for the calendar, and that stands in the strip. So whoever wrote still has no answer. */
export const isOnlyEntered = ({ stands, steps }: Job) => {
  const changed = steps.filter(({ looks }) => !looks)
  return (
    stands === 'done' &&
    changed.length > 0 &&
    changed.every((one) => isEntry(one) && /^(?:done|undone)$/.test(one.stands))
  )
}

const spanOf = ({ says, when = '', until }: Step): Span | undefined => {
  if (!when.includes('T')) return undefined
  const from = Date.parse(when)
  return { from, until: until ? Date.parse(until) : from + usuallyMs(says) }
}
/** The day it's on. */
export const dayOfStep = ({ when }: Step, zone: string) =>
  when && (when.includes('T') ? dayThere(new Date(when), zone) : when)
/** Their calendar was read a moment ago, and may have it already, or have it still. */
export const withoutIt = (events: readonly Event[], step: Step) =>
  events.filter(({ title, start }) => title !== step.says || Date.parse(start) !== Date.parse(step.when ?? ''))
/** "Dinner, 19:00", and where it lies between the rest of that day. */
export function besideEntered(step: Step, events: readonly Event[], { zone }: At): Beside {
  const day = dayOfStep(step, zone)!,
    marks = spanOf(step),
    others = withoutIt(events, step),
    strip = stripOf(day, others, zone, { marks }),
    about = marks ? `${step.says}, ${clockOf(marks.from, zone)}` : step.says
  return {
    about,
    put: strip.mark && fitsIn(step.says, strip.mark) ? step.says : '',
    strip,
    told: [
      about,
      ...thingsIn({ day }, others, zone)
        .map((event) => rowOf(event, zone))
        .map(({ hour, says }) => [hour, says].filter(Boolean).join(', ')),
    ].join('. '),
  }
}
