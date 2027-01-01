// "Put dinner in my calendar." When a rule is sure what goes in and when, our own code asks for that step, and nobody thinks. Everything after it is like any other step: whether it may, the arrow back, and a card when somebody else would hear of it.
import { CALENDARS, type CalendarApp } from '@kakite/core/day/event'
import { intoCalendar, type Put } from '@kakite/core/day/into-calendar'
import { accountOf } from '@kakite/core/sentence/which'
import { partsNow } from '@kakite/core/zones'
import type { Connected } from '../apps/connected.ts'
import { endsAs, FREE, isCall, type Call } from '../kept/jobs.ts'
import type { Item } from '../openai.ts'
import { lastOf, shownApp } from './app-action.ts'
import { ourCall } from './as-tools.ts'
import { argsOf, cameOf } from './heard.ts'
import type { Working } from './working.ts'

/** Our own name for the step, so a job that's picked up again knows how far it was. */
const PUTS = 'day-puts'

type Create = { name: string; args: Record<string, unknown> }
/** By the clock on their wall, and the zone beside it. Google would write to everybody in it and add a video call, unless it's told not to. */
const CREATES: Record<CalendarApp, (its: { title: string; start: string; end: string; zone: string }) => Create> = {
  googlecalendar: ({ title, start, end, zone }) => ({
    name: 'GOOGLECALENDAR_CREATE_EVENT',
    args: {
      calendar_id: 'primary',
      summary: title,
      start_datetime: start,
      end_datetime: end,
      timezone: zone,
      send_updates: 'none',
      create_meeting_room: false,
    },
  }),
  outlook: ({ title, start, end, zone }) => ({
    name: 'OUTLOOK_CALENDAR_CREATE_EVENT',
    args: { subject: title, start_datetime: start, end_datetime: end, time_zone: zone },
  }),
}
const isCalendar = (app: string): app is CalendarApp => CALENDARS.some((one) => one === app)

/** Nothing when they have no calendar it may put something into. Then somebody has to say so. */
export async function putCall(job: Working, { title, start, end, app }: Put): Promise<Item | undefined> {
  const { zone } = job.row.from,
    all = job.apps.filter(
      (one) => isCalendar(one.app) && one.works && one.may.mine !== 'never' && (!app || one.app === app),
    ),
    at: Connected | undefined =
      all.length > 1 ? accountOf(all, { said: job.row.asked, last: await lastOf(job.row.owner, all) }) : all[0]
  if (!at) return undefined
  const onTheWall = (one: Date) => new Date(partsNow(one, zone)).toISOString().slice(0, 19),
    its = CREATES[at.app as CalendarApp]({ title, start: onTheWall(start), end: onTheWall(end), zone })
  return ourCall(PUTS, its, title, at)
}

const callIn = (job: Working): Call | undefined => job.heard.filter(isCall).find(({ call_id: id }) => id === PUTS)
/** How it went. Nothing at all while it was never asked for. */
export function putIn(job: Working): 'done' | 'not' | undefined {
  if (!callIn(job)) return undefined
  const step = job.row.steps.find(({ id }) => id === PUTS)
  return step?.stands === 'done' || step?.stands === 'undone' ? 'done' : 'not'
}
/** Their answer stands on its card, so nobody starts to think now. It stands there as something that didn't work, and they can try it again. */
export async function showsItsMissing(job: Working) {
  const call = callIn(job),
    { they_said: isTheirNo } = (cameOf(job.heard, PUTS) ?? {}) as { they_said?: unknown }
  if (!call || isTheirNo || job.row.steps.some(({ id }) => id === PUTS)) return
  const { kakite_says: title, kakite_account: label } = argsOf(call),
    at = job.apps.find((one) => isCalendar(one.app) && one.label === label)
  await job.step(PUTS, { says: String(title), stands: 'no', ...(at && shownApp(at)) })
}

/** That was all, unless they've said something meanwhile. Says if there's more to do. */
export async function endsHere(job: Working): Promise<boolean> {
  await job.save((now) => (now.saidSince.length || now.undoing.length ? {} : { stands: endsAs(now), ...FREE }))
  return job.row.stands === 'going'
}

/** "Put dinner with Daniel in my calendar on Saturday at seven", with no letter open. Nothing when it isn't only that, or isn't certain: then the brain does it. */
export async function putsInCalendar(job: Working): Promise<boolean | undefined> {
  const { from, rounds, saidSince, undoing, asked } = job.row
  if (from.letter || from.example || rounds || saidSince.length || undoing.length) return undefined
  const went = putIn(job)
  if (went) return went === 'done' ? endsHere(job) : undefined
  if (job.heard.some(isCall)) return undefined
  const order = intoCalendar(asked, { now: Date.now(), zone: from.zone }),
    call = order?.put && !order.rest && (await putCall(job, order.put))
  if (!call) return undefined
  await job.save(job.hear(call))
  return true
}
