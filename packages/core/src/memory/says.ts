// The words people see about what's remembered.
import type { Reader } from '../cards/card.ts'
import { type Body, type Place, type Thing } from '../kept/thing.ts'
import { inside } from './never.ts'
import { OFTEN } from './told.ts'
import { A_DAY_MS } from './until.ts'

/* ---------- the words people see ---------- */

/** Where they were reached. With nothing but an address, that's what stands where the name would be. */
export const addressOf = ({ name, address }: Reader) =>
  address ?? (/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(name) ? name : undefined)
const isEmail = (place: Place) => place.address?.includes('@') === true
/** For whoever thinks: "dad@example.com in Gmail, from Work". */
export const whereIn = ({ app, account, address, called }: Place) =>
  `${address ? `${address} in ` : called ? `"${called}" in ` : ''}${app}${account ? `, from ${account}` : ''}`
/** Three times "shorter" is a habit, and no reason to lose what matters. */
export const SHORT_KEEPS = 'Short never leaves out a day, a sum, a "not", or that something can\'t be taken back.'
const whereAt = (place: Place) => (isEmail(place) || place.app === 'Email' ? 'by email' : `on ${place.app}`)
/** "Dad is Peter Weber, by email." Written to somewhere else for the first time: "Dad is on Telegram now." */
export function lineOf({ kind, words, body }: Pick<Thing, 'kind' | 'words' | 'body'>): string {
  if (kind !== 'person') return words
  const { name, at = [], quiet } = body as Body<'person'>,
    [place] = at
  if (quiet && !name && !place) return `I never bring up ${inside(words)}.`
  if (place && at.length > 1 && place.times <= 1)
    return isEmail(place)
      ? `You write to ${inside(words)} at ${place.address} now.`
      : `${words} is on ${place.app} now.`
  return `${words}${name ? ` is ${name}` : ''}${place ? `, ${whereAt(place)}` : ''}.`
}
/** One line for one thing they asked, however many are new: "Dad is Peter Weber, and Ada is Ada Obi." */
export function linesTogether(all: readonly Pick<Thing, 'kind' | 'words' | 'body'>[]) {
  const [first, ...rest] = all
  if (!first) return ''
  if (!rest.length) return lineOf(first)
  const says = all.map((one) =>
    one.kind === 'person'
      ? `${one.words}${(one.body as Body<'person'>).name ? ` is ${(one.body as Body<'person'>).name}` : ''}`
      : lineOf(one).replace(/\.$/, ''),
  )
  return `${says.slice(0, -1).join(', ')}, and ${says.at(-1)}.`
}
/** "on 28 December", and "today" for today. */
export function dayIn(at: string, now = new Date(), zone?: string) {
  const day = (one: Date) =>
      new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', ...(zone && { timeZone: zone }) }).format(one),
    was = new Date(at)
  if (day(was) === day(now)) return 'today'
  if (day(was) === day(new Date(now.getTime() - A_DAY_MS))) return 'yesterday'
  return `on ${new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', ...(day(was).slice(0, 4) !== day(now).slice(0, 4) && now.getTime() - was.getTime() > 300 * A_DAY_MS && { year: 'numeric' }), ...(zone && { timeZone: zone }) }).format(was)}`
}
/** Where a line is from: "You signed it on 12 December." */
export function fromOf({ kind, words, body }: Pick<Thing, 'kind' | 'words' | 'body'>, now = new Date(), zone?: string) {
  const { from, at: [place] = [] } = body as Body<'person'>,
    day = dayIn(from.by === 'sent' && place ? place.last : from.at, now, zone)
  if (from.by === 'sent') return `You wrote to ${kind === 'person' ? inside(words) : 'them'} ${day}.`
  return from.by === 'often'
    ? `You asked for it ${OFTEN} times, last ${day}.`
    : `You ${from.by === 'signed' ? 'signed' : 'wrote'} it ${day}.`
}
