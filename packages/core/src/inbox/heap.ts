// Many emails at once: all the adverts, or everything from one shop. They're put away together and never deleted, and it only happens once they've seen what it would be.
import { z } from 'zod'
import { listed } from '../listed.ts'

const MOST_MAILBOXES = 10
/** Words that stand where a name would, and whom or what they mean somebody has to think about: "from him", "from last week", "from my bank". */
const NOT_A_SENDER =
    /^(?:him|her|them|it|me|you|us|people|every(?:body|one)|some(?:body|one)|any(?:body|one)|(?:the )?(?:shops?|stores?)|today|yesterday|(?:mon|tues|wednes|thurs|fri|satur|sun)day|january|february|march|april|may|june|july|august|september|october|november|december|\d+)$/i,
  ABOUT_ONE =
    /^(?:[Tt]he|[Mm]y|[Oo]ur|[Hh]is|[Hh]er|[Tt]heir|[Tt]his|[Tt]hat|[Tt]hese|[Tt]hose|[Ll]ast|[Aa]ll|[Aa]ny|[Aa]n?|[Bb]efore|[Aa]fter) \p{Ll}/u
/** Which ones: without a name it's the adverts. */
const sender = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .refine((one) => !NOT_A_SENDER.test(one) && !ABOUT_ONE.test(one))
  .optional()
export const OfHeap = z.strictObject({ from: sender })
/** What lies there, asked of one of their mailboxes. */
export const ToHeap = z.strictObject({ do: z.literal('heap'), at: z.uuid(), from: sender })
export type ToHeap = z.infer<typeof ToHeap>
/** They saw them and pressed it: all of those, as of then. What has come since stays where it is. */
export const Sweeps = z.strictObject({
  from: sender,
  at: z.array(z.uuid()).min(1).max(MOST_MAILBOXES),
  before: z.iso.datetime(),
})
export type Sweeps = z.infer<typeof Sweeps>

/** What lies in one mailbox. */
export type Heap = {
  /** Which of their connected apps, by our own id for it. */ at: string
  many: number
  /** There are more than that, and nobody counted on. */ isMore?: true
  /** Who sent them, the newest first, each once. */ by: string[]
  /** Only of the newest ones, because there are too many to look at each. */ isSome?: true
  newest: { by: string; about: string; at: string }[]
  /** When somebody looked. What comes after that isn't meant. */ before: string
}

const SHOWN = 3
/** "Fern" and "FERN" are one shop. */
export const eachOnce = (names: readonly string[]) =>
  names.filter((name, i) => names.findIndex((one) => one.toLowerCase() === name.toLowerCase()) === i)
/** From all their mailboxes together. */
export type Heaped = Omit<Heap, 'at'>
export function together(all: readonly Heap[]): Heaped {
  return {
    many: all.reduce((sum, { many }) => sum + many, 0),
    by: eachOnce(all.flatMap((one) => one.by)),
    newest: all
      .flatMap(({ newest }) => newest)
      .toSorted((a, b) => Date.parse(b.at) - Date.parse(a.at))
      .slice(0, SHOWN),
    before: all.map(({ before }) => before).toSorted()[0] ?? new Date().toISOString(),
    ...(all.some(({ isMore }) => isMore) && { isMore: true as const }),
    ...(all.some(({ isSome }) => isSome) && { isSome: true as const }),
  }
}

const counted = (n: number) => n.toLocaleString('en-US'),
  emails = (n: number) => (n === 1 ? 'email' : 'emails')
/** "38 emails, from 9 shops". How many shops it is only when somebody looked at all of them. */
export function saysHeap({ many, isMore, by, isSome }: Heaped, from: string | undefined) {
  const all = `${isMore ? 'More than ' : ''}${counted(many)} ${emails(many)}`
  if (from) return `${all} from ${by.length === 1 ? by[0]! : from}`
  return isSome ? `${all} from shops` : `${all}, from ${by.length === 1 ? 'one shop' : `${by.length} shops`}`
}
export const saysNoHeap = (from: string | undefined, where: readonly string[]) =>
  `${from ? `Nothing from ${from}` : 'No adverts'} in your ${listed(where)}.`
/** Afterwards, and as it stands in Library. */
export const saysPutAway = (many: number, isMore = false) =>
  many
    ? `${counted(many)} put away. ${many === 1 ? 'It’s' : 'They’re'} not deleted.${isMore ? ' There are more.' : ''}`
    : 'They were put away already.'
export const saysBack = (many: number) => `${many === 1 ? 'It’s' : 'They’re'} back in your inbox.`
