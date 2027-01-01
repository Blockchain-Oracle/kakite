// One thing in one of their apps, read by our own code: how it's looked at again, how it's taken out, and what of it somebody would see. No AI is asked for any of it.
// What the apps really answer was tried with the calendar, Notion and Todoist: context/tools/apps/changed.mjs. Outlook is as Microsoft writes it down, and wasn't tried.
import type { Version } from '@kakite/core/kept/changed-since'
import { momentIn } from '../agent/when-it-is.ts'
import { objects } from './what-came-back.ts'

type Its = {
  /** The actions that put one in or change it. */ of: RegExp
  reads: string
  takes: string
  /** What both call its code. */ by: string
  /** In which calendar. Without it, it's their own one. */ inside?: { name: string; usual: string }
  /** Nobody gets an email about it: only what nobody else is in is taken out like this. */ quietly?: Record<
    string,
    unknown
  >
}
const ALL: readonly Its[] = [
  {
    of: /^GOOGLECALENDAR_(?:\w*EVENT\w*|QUICK_ADD)$/,
    reads: 'GOOGLECALENDAR_EVENTS_GET',
    takes: 'GOOGLECALENDAR_DELETE_EVENT',
    by: 'event_id',
    inside: { name: 'calendar_id', usual: 'primary' },
    quietly: { send_updates: 'none' },
  },
  {
    of: /^OUTLOOK_\w*EVENT\w*$/,
    reads: 'OUTLOOK_GET_EVENT',
    takes: 'OUTLOOK_DELETE_CALENDAR_EVENT',
    by: 'event_id',
  },
  { of: /^TODOIST_\w*TASK\w*$/, reads: 'TODOIST_GET_TASK', takes: 'TODOIST_DELETE_TASK', by: 'task_id' },
  { of: /^NOTION_\w*PAGE\w*$/, reads: 'NOTION_RETRIEVE_PAGE', takes: 'NOTION_ARCHIVE_NOTION_PAGE', by: 'page_id' },
]
export type Asked = { name: string; args: Record<string, unknown> }
/** How to look at it again. `action`: what it was put in with, and `args` with what. Or only the app. Nothing for an app where we don't know that. */
export function againIn(
  action: string,
  id: string,
  args: Record<string, unknown>,
): { reads: Asked; takes: Asked } | undefined {
  const its = ALL.find(({ of, reads }) => of.test(action) || reads.startsWith(`${action.toUpperCase()}_`))
  if (!its) return undefined
  const { reads, takes, by, inside, quietly } = its,
    which = { [by]: id, ...(inside && { [inside.name]: args[inside.name] || inside.usual }) }
  return { reads: { name: reads, args: which }, takes: { name: takes, args: { ...which, ...quietly } } }
}

const NAMES = ['summary', 'subject', 'content', 'title', 'name'],
  CHANGED = ['updated', 'lastModifiedDateTime', 'last_edited_time', 'updated_at']
type Any = Record<string, unknown>
const inside = (value: unknown): Any =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Any) : {}
const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined)
/** Notion keeps a page's name among its other fields, in pieces. */
const titleIn = (properties: unknown) =>
  Object.values(inside(properties))
    .map(inside)
    .filter(({ type }) => type === 'title')
    .flatMap(({ title }) => (Array.isArray(title) ? title : []))
    .map((piece) => text(inside(piece).plain_text) ?? '')
    .join('')
const whenOf = (value: unknown, zone: string) => {
  const { dateTime, date, timeZone } = inside(value),
    is = text(value) ?? text(dateTime) ?? text(date)
  return is && (momentIn(is, text(timeZone) ?? zone) ?? is)
}
const whoIn = (attendees: unknown) =>
  (Array.isArray(attendees) ? attendees : [])
    .map(inside)
    .filter(({ self }) => self !== true)
    .map(({ email, emailAddress }) => text(email) ?? text(inside(emailAddress).address))
    .filter((one) => one !== undefined)
    .map((one) => one.toLowerCase())

export type AsItIs = { version: Version; isGone: boolean; changedAt?: string }
/** What somebody would see of the thing with this code in an app's answer. Nothing when it isn't in there. */
export function asItIs(data: unknown, id: string, zone: string): AsItIs | undefined {
  const one = objects(data).find((its) => its.id === id)
  if (!one) return undefined
  const at = whenOf(one.start ?? one.due, zone),
    until = whenOf(one.end, zone),
    where = text(one.location) ?? text(inside(one.location).displayName),
    who = whoIn(one.attendees),
    editor = text(inside(one.last_edited_by).id),
    changedAt = CHANGED.map((name) => text(one[name])).find(Boolean)
  return {
    version: {
      name: NAMES.map((name) => text(one[name])).find(Boolean) ?? titleIn(one.properties),
      ...(at && { at }),
      ...(until && { until }),
      ...(where && { where }),
      ...(who.length && { who }),
      ...(one.checked === true && { isDone: true }),
      ...(editor && { editor }),
    },
    isGone: one.status === 'cancelled' || [one.isCancelled, one.in_trash, one.archived, one.is_deleted].includes(true),
    ...(changedAt && { changedAt }),
  }
}
