// What two people want to do together: "we have lunch", "I call you", "we meet for a walk". Kept as the middle of a question, so that it only needs "Can" before it and a time behind it.
import { bareName } from '../kept/thing.ts'
import { listed } from '../listed.ts'
import { capital } from '../memory/until.ts'
import { dayThere, partsNow } from '../zones.ts'
import type { At } from '../deeds/deed.ts'
import { DAY_MS, midnightOf } from '../sentence/when/words.ts'
import { saysDay } from '../sentence/when/says.ts'
import { isOneDay, type Range } from './range.ts'
import { hourInWords } from './says.ts'

const MOST_WORDS = 6,
  /** About something else or somebody else, or there's a time in it. Somebody has to read that. */
  NOT_PLAIN =
    /\b(?:my|mine|me|his|her|hers|him|their|theirs|them|our|us|your|yours|you|it|its|that|this|these|those|there|here|and|or|but|if|when|then|so|not|without|with|before|after|soon|next|days?|weeks?|weekend|month|today|tomorrow|tonight|morning|afternoon|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/,
  /** These are had. For anything else people meet. */
  IS_HAD =
    /^(?:(?:a|an|some|another) )?(?:(?:quick|short|long|small|little|video|phone|early|late) )*(?:breakfast|brunch|lunch|dinner|supper|meal|coffee|tea|ice cream|cake|drinks?|call|meeting|chat|talk|conversation|picnic|barbecue)$/
const isPlain = (said: string) => said.split(' ').length <= MOST_WORDS && !NOT_PLAIN.test(said)
/** "have lunch" */
export const weDo = (doing: string) => (isPlain(doing) ? `we ${doing}` : undefined)
/** "lunch", "a walk" */
export const weDoFor = (thing: string) =>
  isPlain(thing) ? (IS_HAD.test(thing) ? `we have ${thing}` : `we meet for ${thing}`) : undefined

const A_THING =
  /^we (?:have|get|grab|eat|do|play|meet for|go for|go to|go on)(?: (?:a|an|the|some|another))? (?<thing>.+)$/
const thingIn = (what: string) => A_THING.exec(what)?.groups?.['thing']
/** "Lunch", or "Can we meet?" when there's no name for it. */
export const aboutOf = (what: string) => capital(thingIn(what) ?? `can ${what}?`)

const dayAs = (at: number, zone: string, how: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-GB', { ...how, timeZone: 'UTC' }).format(new Date(dayThere(new Date(at), zone))),
  weekdayOf = (at: number, zone: string) => dayAs(at, zone, { weekday: 'long' })
/** The weekday is enough for a week, and after that it's the date too. Never "tomorrow": it may be read a day later. */
function dayIn(day: number, { now, zone }: At) {
  const away = midnightOf(partsNow(new Date(day), zone)) - midnightOf(partsNow(new Date(now), zone)),
    weekday = weekdayOf(day, zone)
  if (away === 0) return 'today'
  return away < 7 * DAY_MS ? weekday : `${weekday} ${dayAs(day, zone, { day: 'numeric', month: 'long' })}`
}
/** "Tuesday at one", "Thursday 14 January at half past twelve". With the week said before it, the weekday is enough. */
export const timeSays = (from: number, here: At, isWeekSaid = false) =>
  `${isWeekSaid ? weekdayOf(from, here.zone) : dayIn(from, here)} at ${hourInWords(from, here.zone)}`
/** "Can we have lunch on Tuesday at one?" */
export function asksFor(what: string, from: number, here: At) {
  const time = timeSays(from, here)
  return `Can ${what} ${time.startsWith('today') ? '' : 'on '}${time}?`
}
/** "Can we have lunch next week? Tuesday at one, Thursday at half past twelve or Friday at one." */
export function asksWhich(what: string, times: readonly number[], range: Range, here: At) {
  const { says } = range,
    isWeekSaid = Boolean(says) && Date.parse(range.to) - Date.parse(range.from) < 7 * DAY_MS,
    all = times.map((from) => timeSays(from, here, isWeekSaid))
  return `Can ${[what, says].filter(Boolean).join(' ')}? ${capital(listed(all, 'or'))}.`
}
/** "You’re free on Tuesday at one or Thursday at half past twelve.", for whoever wants it signed or hears the page. */
export const freeTimesSay = (times: readonly number[], here: At) =>
  `You’re free on ${listed(
    times.map((from) => timeSays(from, here)),
    'or',
  )}.`
/** Whoever is asked picks one of them. */
export const letChoose = (name: string) => `Let ${name} choose`
/** "Let her choose.", "Maya can pick." */
export function saysLetChoose(said: string, name: string) {
  const who = `(?:${['her', 'him', 'them', 'she', 'he', 'they', bareName(name)].join('|')})`
  return new RegExp(`^(?:let ${who}|${who} (?:can|may|should)) (?:choose|pick|decide)(?: one| a (?:day|time))?$`).test(
    bareName(said),
  )
}

/** "You have no time for lunch next week." */
export function noTimeSays(what: string, range: Range, here: At) {
  const thing = thingIn(what),
    day = saysDay(new Date(`${range.from}T12:00Z`), { now: here.now, zone: 'UTC' }),
    when = isOneDay(range)
      ? !day
        ? 'today'
        : day === 'tomorrow'
          ? day
          : `on ${day}`
      : (range.says ?? 'in the next seven days')
  return `You have no time ${thing ? `for ${thing} ` : ''}${when}.`
}
