// "Move lunch to two." When a rule finds that one thing in their calendar and knows where it goes, our own code asks for the steps, and nobody thinks: look at it as it stands right now, and give it the new time.
// When nobody else is in it, it's simply done, with the arrow back. With others in it, it waits on a card: they'd get an email about it.
import { isCalendar, type Event } from '@kakite/core/day/event'
import { shortName, type Moved } from '@kakite/core/day/moved'
import { goesTo, movesIn, toRead, whichOne } from '@kakite/core/day/moves'
import { namedFrom } from '@kakite/core/day/named'
import type { At } from '@kakite/core/deeds/deed'
import { againIn, asItIs } from '../apps/as-it-is.ts'
import { ownIn } from '../apps/what-came-back.ts'
import { daysFor } from '../day/read.ts'
import { movesTo } from '../day/writes.ts'
import { isCall } from '../kept/jobs.ts'
import { isFilled, whoElse } from '../kinds.ts'
import { shownApp, type Plan } from './app-action.ts'
import { around } from './around.ts'
import { ourCall } from './as-tools.ts'
import { argsOf, cameOf } from './heard.ts'
import { endsHere } from './into-calendar.ts'
import type { Args } from './tool.ts'
import { untilIn, whenIn } from './when-it-is.ts'
import type { Working } from './working.ts'

/** Our own names for the two steps, so a job that's picked up again knows how far it was. */
const OPENS = 'day-opens',
  MOVES = 'day-moves'

/** Says if there's more to do. Nothing at all when it isn't that, or isn't certain: then the brain does it. */
export async function movesInCalendar(job: Working): Promise<boolean | undefined> {
  const { from, rounds, saidSince, undoing, asked } = job.row
  if (from.letter || from.example || rounds || saidSince.length || undoing.length) return undefined
  const move = movesIn(asked),
    here = { now: Date.now(), zone: from.zone },
    its = job.heard.filter(isCall)
  if (!move || its.some(({ call_id: id }) => id !== OPENS && id !== MOVES)) return undefined
  if (its.some(({ call_id: id }) => id === MOVES)) {
    const step = job.row.steps.find(({ id }) => id === MOVES)
    return step?.stands === 'done' || step?.card ? endsHere(job) : undefined
  }
  if (!its.length) {
    const event = await find(job, here)
    if (!event) {
      // Somebody thinks about it now, so it begins anew.
      if (job.row.steps.length) await job.save(({ steps }) => ({ steps: steps.filter(({ id }) => id !== OPENS) }))
      return undefined
    }
    const at = job.apps.find(({ id }) => id === event.at)!,
      // Without a name of its own it's their main one, and only that one is surely theirs alone.
      inside = (event.calendar && event.inside) || 'primary',
      reads = againIn(at.app, event.id, { calendar_id: inside })!.reads
    await job.save(job.hear(ourCall(OPENS, reads, `Look at ${shortName(nameOf(event))}`, at)))
    return true
  }
  // As it stands right now, and by the code it has in what was heard.
  const opened = job.row.steps.find(({ id }) => id === OPENS),
    at = job.apps.find(({ id }) => id === opened?.at),
    came = cameOf(job.heard, OPENS),
    [id] = ownIn(came),
    now = id ? asItIs(came, id, from.zone) : undefined
  if (!id || !at || !isCalendar(at.app) || !now || now.isGone || !now.version.at || !now.version.until) return undefined
  const { name, at: start, until: end, who = [] } = now.version,
    goes = goesTo(move, { start, end }, here)
  if (!goes) return undefined
  const inside = String(argsOf(its[0]!).calendar_id ?? 'primary'),
    call = movesTo(at.app, { id, inside, ...goes, zone: from.zone, tells: who.length > 0 })
  await job.save(job.hear(ourCall(MOVES, call, name, at)))
  return true
}
const nameOf = ({ title = '', who = [] }: Event) => ({ name: title, who: who.map(({ name }) => name) })

/** The one thing they mean, out of all their calendars. One that can't be read, or that they want to be asked about first, could have another one of that name. */
async function find(job: Working, here: At): Promise<Event | undefined> {
  const move = movesIn(job.row.asked),
    span = move && toRead(move, here),
    all = job.apps.filter(({ app, works }) => isCalendar(app) && works)
  if (!span || !all.length || all.some(({ may }) => may.reads !== 'always' || may.mine === 'never')) return undefined
  const [from, until] = [span.from, span.until].map((one) => new Date(one).toISOString()) as [string, string]
  await job.step(OPENS, { says: 'Look in your calendar', stands: 'doing', looks: true, ...shownApp(all[0]!) })
  const [days, has] = await Promise.all([
    Promise.all(all.map(({ id }) => daysFor(job.row.owner, { at: id, from, until }))).catch(() => undefined),
    job.remembers(),
  ])
  const named = namedFrom(has.people),
    event = days?.every(({ partial }) => !partial)
      ? whichOne(move, days.flatMap(({ events }) => events).map(named), here)
      : undefined
  return event?.isTheirs && goesTo(move, event, here) ? event : undefined
}

/** Something in their calendar gets another time, whoever asked for that step. It was looked at before, so it's known where it stood and who is in it. */
export function movedIn(job: Working, { at, kind: { inputs } }: Plan, args: Args): Moved | undefined {
  const [id, ...more] = inputs.changes
      .flatMap((name) => [args[name]].flat())
      .filter(isFilled)
      .map(String),
    { zone } = job.row.from,
    when = whenIn(args, zone)
  if (!id || more.length || !isCalendar(at.app) || !when?.includes('T')) return undefined
  const had = around(job),
    was = had.read.flatMap((one) => asItIs(one, id, zone) ?? []).findLast(({ version }) => version.name)?.version
  if (!was?.at?.includes('T') || Date.parse(was.at) === Date.parse(when)) return undefined
  const until =
      untilIn(args, zone) ??
      (was.until && new Date(Date.parse(when) + Date.parse(was.until) - Date.parse(was.at)).toISOString()),
    who = whoElse(inputs, args, had).map((one) => calledHere(job, one).name)
  return {
    name: was.name,
    from: { at: was.at, ...(was.until && { until: was.until }) },
    to: { at: when, ...(until && { until }) },
    ...(who.length && { who }),
  }
}
/** A calendar often knows only somebody's address. Whoever they wrote to before has a name here. */
export function calledHere<One extends { name: string; address?: string }>(job: Working, one: One): One {
  const address = (one.address ?? one.name).toLowerCase(),
    known = job.memory?.has.people.find(({ body }) => body.at?.some((its) => its.address?.toLowerCase() === address))
  return known ? { ...one, name: known.words, address } : one
}
