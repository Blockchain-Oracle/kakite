// Is this a question for their calendar or their mail? Only then is either looked at, and only the days it's about.
import { MOST_PLANNED_DAYS, PLANNED_DAYS } from '../constants/waiting.ts'
import { type Days, dayAfter, daysIn } from '../memory/days.ts'

export type App = 'calendar' | 'mail'

const ASKS = /\?\s*$|^\W*(?:what|when|where|who|whose|which|why|how|did|do|does|is|are|was|were|am|has|have|any|can (?:i|you tell|we)|could i|tell me|show me|check|read me)\b/i
/** What somebody said about Friday is in the notebook, not in the calendar. */
const TOLD = /\b(?:say|says|said|tell|told|promise[ds]?|mean[st]?|remember)\b/i
const PLANS = /\b(?:calendars?|schedules?d?|agenda|appointments?|meetings?|events?|busy|free|available|planned|plans?|booked)\b|\bwhat(?:['’]?s| is| do i have)(?: on)?(?: my)? next\b/i
/** Theirs to know: "Do I have something Friday?", not "Is the library open on Friday?" */
const OWN = /\b(?:i|my|me|we|our)\b|\bwhat(?:['’]?s| is) (?:on|happening|today|tomorrow|up)\b/i
const MAIL = /\b(?:e-?mails?|mail|inbox|wrote|written|writes? (?:to )?me|repl(?:y|ies|ied)|needs? an answer|waiting|hear[d]? from)\b/i

export function appsFor(signed: string, today: string): App[] {
  if (!ASKS.test(signed)) return []
  const isPlans = !TOLD.test(signed) && (PLANS.test(signed) || (OWN.test(signed) && !MAIL.test(signed) && daysIn(signed, today).length > 0))
  return [...(isPlans ? ['calendar' as const] : []), ...(MAIL.test(signed) ? ['mail' as const] : [])]
}

/** The days it's about, from the first to the last. Without one it's what's coming. */
export function daysOf(signed: string, today: string): Days {
  const all = daysIn(signed, today)
  // "Friday" is the one that's coming. The one that was is only meant when they say so.
  const ahead = all.filter(({ to }) => to >= today)
  const days = /\b(?:last|yesterday|was|were|did|had)\b/i.test(signed) || ahead.length === 0 ? all : ahead
  if (days.length === 0) return { from: today, to: dayAfter(today, PLANNED_DAYS) }
  const [from, to] = [days.map((one) => one.from).toSorted()[0] ?? today, days.map((one) => one.to).toSorted().at(-1) ?? today]
  const most = dayAfter(from, MOST_PLANNED_DAYS)
  return { from, to: to < most ? to : most }
}
