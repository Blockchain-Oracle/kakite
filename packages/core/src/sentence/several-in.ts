// "Open my calendar and Slack, and make it dark." Several orders in one sentence. Only when a rule is sure of every one of them: otherwise somebody reads the whole sentence.
import type { DeedName } from '../deeds/index.ts'
import { cutOf } from '../kept/parts.ts'
import { bareOrder } from './bare.ts'
import { orderIn, type Found, type With } from './order-in.ts'

/** `words`: as they said it, with its "and". */
export type OneOf = { words: string; found: Found }
/** These are a whole sentence, or begin something that has a card of its own. */
const ALONE: ReadonlySet<DeedName> = new Set([
  'teach',
  'tell',
  'routine',
  'inbox',
  'day',
  'times',
  'lookout',
  'put_away',
  'attached',
  'letter',
  'answer',
  'code',
  'fill_in',
  'file',
])
const ENDS = /,?(?:\s+(?:please|now|for me|thanks|thank you))?[\s,;.!?]*$/i,
  JOINS = /^(?:and then|and also|and|then|also)\s+/i,
  /** "my calendar, Slack and Notes" */ IN_A_LIST = /(,\s*(?:and\s+)?|\s+and\s+)/i,
  /** "Open", or "turn on": that many words of the first one can go for all of them. */ MOST_LEADS = 2

/** "Open my calendar and Slack": what was only said once goes for all of them. */
function listIn(part: string, here: With): (OneOf | undefined)[] | undefined {
  const [first = '', ...rest] = part.replace(ENDS, '').split(IN_A_LIST),
    begins = bareOrder(first).split(' ')
  if (!rest.length || begins.length < 2) return undefined
  for (let most = 1; most <= MOST_LEADS; most++) {
    const all = [{ words: first, found: orderIn(first, here) }]
    for (let i = 0; i < rest.length; i += 2)
      all.push({
        words: /and/i.test(rest[i]!) ? `and ${rest[i + 1]}` : rest[i + 1]!,
        found: orderIn([...begins.slice(0, most), rest[i + 1]].join(' '), here),
      })
    if (all.every((one): one is OneOf => one.found !== undefined)) return all
  }
  return undefined
}

export function severalIn(said: string, here: With): OneOf[] | undefined {
  const all = cutOf(said).flatMap((words, i) => {
    const its = (i ? words.replace(JOINS, '') : words).replace(/[,;]$/, ''),
      found = orderIn(its, here)
    return found ? [{ words, found }] : (listIn(its, here) ?? [undefined])
  })
  const isSure = (one: OneOf | undefined): one is OneOf =>
    one !== undefined && !one.found.which && !ALONE.has(one.found.deed)
  return all.length > 1 && all.every(isSure) ? all : undefined
}
