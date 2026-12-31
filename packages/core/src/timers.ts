// A timer is Kakite's own, so it starts at once and nobody has to think about it. Only a sentence that can't mean anything else is taken for one here. Everything else goes to the brain, which can set one too.
import { bareName, newThing, type Body, type Change } from './things.ts'

export const LONGEST_TIMER_MS = 24 * 3_600_000

const WORDS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  ninety: 90,
}
const UNITS: Record<string, number> = {
  second: 1_000,
  sec: 1_000,
  minute: 60_000,
  min: 60_000,
  hour: 3_600_000,
  hr: 3_600_000,
}
const NUMBER = `\\d+|${Object.keys(WORDS).join('|')}`,
  LONG = `(?:${NUMBER})(?:[ -](?:${NUMBER}))? (?:${Object.keys(UNITS).join('|')})s?`
/** "Twenty five" is 25, and "half an hour" is the only half people say. */
const countOf = (said: string) => said.split(/[ -]/).reduce((sum, one) => sum + (WORDS[one] ?? Number(one)), 0)
const longOf = (said: string) =>
  [
    ...said.matchAll(new RegExp(`((?:${NUMBER})(?:[ -](?:${NUMBER}))?) (${Object.keys(UNITS).join('|')})s?`, 'g')),
  ].reduce((sum, [, count = '', unit = '']) => sum + countOf(count) * UNITS[unit]!, 0)
const SETS = new RegExp(
  `^(?:(?:please|can you|ok|okay) )*(?:set |start |give me |make )?(?:a |the |me a )?(?:timer (?:for |of )?(${LONG}(?: (?:and )?${LONG})*)|(${LONG}(?: (?:and )?${LONG})*) timer)(?: (?:for|called|named) (?:the )?([\\p{L}\\p{N} ]{1,40}))?(?: please)?$`,
  'u',
)

/** "Set a timer for ten minutes for the pasta." Nothing, when it could be anything else. */
export function saidTimer(said: string): { ms: number; name: string } | undefined {
  const [, after, before, name = ''] =
      bareName(
        said.replaceAll('-', ' ').replaceAll('half an hour', '30 minutes').replaceAll('half hour', '30 minutes'),
      ).match(SETS) ?? [],
    long = after ?? before
  const ms = long ? longOf(long) : 0
  return ms > 0 && ms <= LONGEST_TIMER_MS ? { ms, name: name.replace(/ please$/, '') } : undefined
}

export const newTimer = (ms: number, name: string, now = Date.now()): Change =>
  newThing('timer', name, { ends: new Date(now + ms).toISOString(), long: ms })
/** What's left of it. Held, it stands still. */
export const leftOf = ({ ends, left }: Body<'timer'>, now = Date.now()) => left ?? Math.max(0, Date.parse(ends) - now)
export const isRinging = (body: Body<'timer'>, now = Date.now()) => leftOf(body, now) === 0
