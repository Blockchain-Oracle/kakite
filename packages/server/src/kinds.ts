// What an action of an app does to the world, and so whether it may just be done. The clever part sorts it once, from what its maker wrote. Then only our own code decides.
// Tried on 35 real actions: context/tools/brain/sorting.mjs. Change the rules only with that.
import { createHash } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import type { Action } from './apps/composio.ts'
import { db } from './db/index.ts'
import { actions } from './db/schema.ts'
import { ask } from './openai.ts'

/** From harmless to not. When it's unclear, it's the one further down. */
const KINDS = ['reads', 'mine', 'others', 'gone', 'money', 'lock'] as const
export type Kind = (typeof KINDS)[number]
export type Sorted = {
  is: Kind
  inputs: {
    /** Filled in, they bring other people in. */ people: string[]
    /** Something it's put into. Others may see what's in there. */ place: string[]
    /** The thing it changes. Others may be in it. */ changes: string[]
    to: string[]
    about: string[]
    words: string[]
  }
}

const SORTER = 'gpt-6.2-sol',
  MOST = 1_500,
  WITHIN_MS = 30_000

const RULES = `You're shown one action of an app that an assistant can use for a person who can't always check it. Say what it does to the world when only the inputs it really needs are filled in.
"reads": it only looks something up. Nothing changes anywhere.
"mine": it makes or changes something in the person's own space, and it can be put back: an event without guests, a task, a page, a draft, a label, a star, moving to the bin. If it only reaches other people once guests, members or somebody it's given to are filled in, it's still "mine", and those inputs go under "people".
"others": whatever is filled in, other people get it, see it or are told: a message, an email, a post, a comment, a reply, an invitation, sharing, answering an invitation.
"gone": it takes something away for good, or empties or overwrites it so that it can't simply be put back.
"money": it pays, buys, orders, subscribes, refunds, moves money, or signs a contract.
"lock": passwords, keys, who may get in, or rules that go on by themselves, such as forwarding, filters and webhooks.
When it's really unclear, take the one that's further down.
"nobody_else": true only when you're sure that nobody but the person sees it or is told, as long as everything under "people" and "to" is left out: an event without guests. False for a post, a comment, a message to a fixed place, and whenever you don't know.
Then its inputs, by their exact names, each list empty when there are none:
"people": filled in or switched on, they make other people see it or be told: guests, members, someone it's given to, make public, tell the guests.
"place": what it's put into, which could be shared with others: a list, a project, a folder, a calendar, a parent page.
"changes": which thing it changes, moves or takes away: its id.
"to": who gets it: addresses, people, a channel, a conversation. "about": its title or subject. "words": the text that people will read, only the one that holds the message itself.`

const names = z.array(z.string())
const Answer = z.strictObject({
  is: z.enum(KINDS),
  nobody_else: z.boolean(),
  people: names,
  place: names,
  changes: names,
  to: names,
  about: names,
  words: names,
})
type Input = { description?: string; default?: unknown }

function told({ name, description, tags, takes }: Action) {
  const { properties = {}, required = [] } = takes as { properties?: Record<string, Input>; required?: string[] }
  const inputs = Object.entries(properties).map(
    ([its, { description: says = '', default: usual }]) =>
      `- ${its}${required.includes(its) ? ' (needed)' : ''}: ${says.slice(0, 200)}${usual === undefined || usual === null ? '' : ` (when left out: ${JSON.stringify(usual)})`}`,
  )
  return `${name}\n${description}\nIts maker's own labels: ${tags.join(', ') || 'none'}\nInputs:\n${inputs.join('\n')}`
}

const CHANGES = ['createHint', 'updateHint', 'destructiveHint']
/** Its maker's label can only make it more careful: "only reads" has to be said by both, and "destroys" by one. */
function careful(is: Kind, reachesNobody: boolean, { tags }: Action, { to, people }: Sorted['inputs']): Kind {
  // Everybody it can reach is somebody that's filled in, like the guests of an event. Without them it's only theirs, and `may` looks if there are any. A post nobody is named in still goes to everyone, so it has to be said as well.
  if (
    is === 'others' &&
    reachesNobody &&
    to.length &&
    to.every((one) => people.includes(one)) &&
    !tags.includes('destructiveHint')
  )
    return 'mine'
  if (is === 'reads' && (!tags.includes('readOnlyHint') || CHANGES.some((one) => tags.includes(one)))) return 'others'
  return is === 'mine' && tags.includes('destructiveHint') ? 'gone' : is
}

const beingSorted = new Map<string, Promise<Sorted>>()
/** Pays for one question to the clever part. */
export type Pay = <T>(work: (cost: (micros: number) => void) => Promise<T>) => Promise<T>
/** `person` and `pay` are only for the bill: what's asked has nothing of theirs in it. `isStranger`: it's from an app somebody added themselves, so what it says about itself never makes it "only looks". */
export function sorted(action: Action, isStranger: boolean, person: string, pay: Pay): Promise<Sorted> {
  // What's kept about a stranger's is kept under its own words, so it says nothing about whose app that is.
  const name = isStranger ? `own:${action.print}` : action.name,
    already = beingSorted.get(name)
  if (already) return already
  const now = (async (): Promise<Sorted> => {
    const [had] = await db().select().from(actions).where(eq(actions.name, name))
    const print = createHash('sha256').update(`${action.print} ${RULES}`).digest('hex')
    if (had?.print === print) return { is: had.is, inputs: had.inputs }
    const {
      is,
      nobody_else: reachesNobody,
      ...found
    } = await pay((cost) =>
      ask({
        model: SORTER,
        rules: RULES,
        asked: told(action),
        answer: Answer,
        name: 'sorted',
        person,
        most: MOST,
        signal: AbortSignal.timeout(WITHIN_MS),
        cost,
      }),
    )
    const real = Object.keys((action.takes as { properties?: object }).properties ?? {}),
      only = (some: string[]) => some.filter((one) => real.includes(one))
    const inputs = {
        people: only(found.people),
        place: only(found.place),
        changes: only(found.changes),
        to: only(found.to),
        about: only(found.about),
        words: only(found.words),
      },
      row = {
        is: isStranger ? (is === 'reads' ? ('mine' as const) : is) : careful(is, reachesNobody, action, inputs),
        inputs,
      }
    await db()
      .insert(actions)
      .values({ name, print, ...row })
      .onConflictDoUpdate({ target: actions.name, set: { print, ...row, at: new Date() } })
    return row
  })()
  beingSorted.set(name, now)
  void now.catch(() => {}).finally(() => beingSorted.delete(name))
  return now
}

/* ---------- may it just be done? ---------- */

const NOTHING = ['', 'none', 'false', 'no', 'private', 'default', 'primary']
/** Filled in with something that means something. "None" and an empty list don't. */
export const isFilled = (value: unknown): boolean =>
  Array.isArray(value)
    ? value.some(isFilled)
    : typeof value === 'object' && value !== null
      ? Object.values(value).some(isFilled)
      : typeof value === 'number'
        ? true
        : typeof value === 'string'
          ? !NOTHING.includes(value.trim().toLowerCase())
          : value === true

const SHARED = /shared|collaborat|public|member|visib/i
/** Everything in what was read that has this very name on it. */
function* holders(value: unknown, id: unknown): Generator<Record<string, unknown>> {
  if (typeof value !== 'object' || value === null) return
  if (!Array.isArray(value) && Object.values(value).includes(id)) yield value as Record<string, unknown>
  for (const inside of Object.values(value)) yield* holders(inside, id)
}
/** Only when the app itself said that nobody else is in there. Not having seen it isn't that. */
function isOnlyTheirs(id: unknown, read: unknown[]) {
  if (!isFilled(id)) return true
  const signs = [...holders(read, id)].flatMap((one) =>
    Object.entries(one)
      .filter(([key]) => SHARED.test(key))
      .map(([, is]) => is),
  )
  return (
    signs.length > 0 &&
    signs.every((is) => is === false || is === null || is === 0 || (Array.isArray(is) && is.length === 0))
  )
}

export const OTHERS_IN_IT = /attendee|guest|member|shared|collaborat|assignee|recipient|participant/i
/** Whose it is. An app that says this showed the thing as it is, and not only its name and day. */
const WHOSE_IT_IS = /creat(?:or|ed_?by)|organi[sz]er|owner|author|added_?by|assign|responsible|sender|user/i
const A_NAME = ['displayName', 'display_name', 'real_name', 'name'],
  AN_EMAIL = ['email', 'address', 'emailAddress']
/** Somebody else's: they asked everybody, and they hear of it. */
const WHO_ASKED = /^(?:organi[sz]er|owner|host)$/i,
  IS_THEIR_OWN = /^is_?(?:organi[sz]er|owner|host|mine)$/i
const isSomebody = (one: unknown): boolean =>
  typeof one === 'object' &&
  one !== null &&
  [...A_NAME, ...AN_EMAIL].some((key) => isFilled((one as Record<string, unknown>)[key]))
/** They themselves. Few apps say "self", so their own address in a connected account counts too. */
const isSelf = (one: unknown, mine: string[] = []) => {
  if (typeof one === 'object' && one !== null && (one as { self?: unknown }).self === true) return true
  const its = whoIs(one),
    address = its?.address ?? its?.name
  return (
    address !== undefined &&
    address.includes('@') &&
    mine.some((own) => own.toLowerCase() === address.trim().toLowerCase())
  )
}
const whoAsked = (one: Record<string, unknown>, mine?: string[]) =>
  Object.entries(one).some(([key, is]) => IS_THEIR_OWN.test(key) && is === true)
    ? []
    : Object.entries(one)
        .filter(([key, is]) => WHO_ASKED.test(key) && isSomebody(is) && !isSelf(is, mine))
        .map(([, is]) => is)
const othersIn = (seen: Record<string, unknown>[], mine?: string[]) =>
  seen
    .flatMap((all) => [
      ...Object.entries(all)
        .filter(([key]) => OTHERS_IN_IT.test(key))
        .flatMap(([, is]) => (Array.isArray(is) ? is.filter((one) => !isSelf(one, mine)) : [is])),
      ...whoAsked(all, mine),
    ])
    .filter(isFilled)
/** Only a list of who's in it says that there's nobody. Without one, whose it is says that too, as long as the whole of it was read. */
const saysWhose = (id: unknown, { read, partly }: Read) =>
  [...holders(read, id)].some((one) => Object.keys(one).some((key) => OTHERS_IN_IT.test(key))) ||
  [
    ...holders(
      read.filter((one) => !partly?.has(one)),
      id,
    ),
  ].some((one) => Object.keys(one).some((key) => WHOSE_IT_IS.test(key)))
/** It was looked at first, and nobody else is in it. An event with guests tells them all when it moves. An answer that says nothing about people doesn't prove that there are none. */
const isAlone = (id: unknown, had: Read) =>
  !isFilled(id) || (saysWhose(id, had) && !othersIn([...holders(had.read, id)], had.mine).length)
const whoIs = (one: unknown): { name: string; address?: string } | undefined => {
  if (typeof one !== 'object' || one === null) return typeof one === 'string' && one !== CUT ? { name: one } : undefined
  const its = {
      ...(one as Record<string, unknown>),
      ...((one as { emailAddress?: unknown }).emailAddress as object | undefined),
    } as Record<string, unknown>,
    first = (keys: string[]) =>
      keys.map((key) => its[key]).find((is): is is string => typeof is === 'string' && is !== ''),
    address = first(AN_EMAIL),
    name = first(A_NAME) ?? address
  return name === undefined ? undefined : { name, ...(address !== undefined && { address }) }
}
/** Who asked them to come, when that's somebody else. */
export const whoAskedFor = (one: Record<string, unknown>, mine?: string[]) =>
  whoAsked(one, mine).flatMap((its) => whoIs(its) ?? [])
/** Two people can be called the same. Then their addresses tell them apart. */
function called(others: unknown[]) {
  const all = others.flatMap((one) => whoIs(one) ?? []),
    each = all.filter(
      (one, i) =>
        all.findIndex(
          ({ name, address }) => (address ?? name).toLowerCase() === (one.address ?? one.name).toLowerCase(),
        ) === i,
    )
  return each.map(({ name, address }) =>
    address !== undefined && address !== name && each.filter((one) => one.name === name).length > 1
      ? `${name} (${address})`
      : name,
  )
}
/** Stands where an app's answer was too long to keep who is in it. */
export const CUT = '… and more people'
/** Everybody else in what it changes, as far as the app said so. */
export const whoElse = ({ changes }: Sorted['inputs'], args: Record<string, unknown>, had: Read) => {
  const all = changes
    .flatMap((one) => [args[one]].flat())
    .filter(isFilled)
    .flatMap((id) => othersIn([...holders(had.read, id)], had.mine))
    .flatMap((one) => whoIs(one) ?? [])
  return [...new Map(all.map((one) => [(one.address ?? one.name).toLowerCase(), one])).values()]
}
/** For a card: who else is in what it changes, moves or takes away. They may be told, and the app's own code for it doesn't say that. */
export function whosInIt(
  { changes }: Sorted['inputs'],
  args: Record<string, unknown>,
  had: Read,
): { name: string; is: string }[] {
  const ids = changes.flatMap((one) => [args[one]].flat()).filter(isFilled)
  if (!ids.length) return []
  const others = ids.flatMap((id) => othersIn([...holders(had.read, id)], had.mine)),
    who = called(others),
    isSure = ids.every((id) => saysWhose(id, had)) && who.length > 0 === others.length > 0 && !others.includes(CUT)
  return [
    ...(who.length ? [{ name: 'Who’s in it', is: who.join(', ') }] : []),
    ...(isSure
      ? []
      : [
          {
            name: who.length ? 'And' : 'Who’s in it',
            is: who.length
              ? 'More people, who I can’t show here.'
              : 'I couldn’t see if others are in it. They may be told.',
          },
        ]),
  ]
}

const AN_ADDRESS = /^(?:url|uri|link|href|website|webhook|endpoint|domain)$|_(?:url|uri|link)$|(?:Url|Uri|Link)$/i,
  A_PAGE =
    /https?:\/\/[^\s"'<>()[\]]+|(?<![\w@./-])(?:www\.[^\s"'<>()[\]]+|(?:[\p{L}\d-]+\.)+\p{L}{2,}(?::\d+)?[/?#][^\s"'<>()[\]]+)/giu
/** Every text in it, however deep, with the name it's under. */
function* texts(value: unknown, name = ''): Generator<[string, string]> {
  if (typeof value === 'string') yield [name, value]
  else if (typeof value === 'object' && value !== null)
    for (const [key, inside] of Object.entries(value)) yield* texts(inside, Array.isArray(value) ? name : key)
}
/** The addresses of pages in a text, without the full stop behind one. "site.com/page" is one too: many apps make a link of that. */
export const pagesIn = (text: string) => [...text.matchAll(A_PAGE)].map(([page]) => page.replace(/[.,;:!?]+$/, ''))
/** "site.com", with nothing behind it. A private word fits in front of the dot as well. */
export const namesASite = (text: string) =>
  [...text.matchAll(/(?<![\w@./-])(?:[\p{L}\d-]+\.)+\p{L}{2,}(?![\w-])/giu)].map(([name]) => name)
/** Somebody else gave it, exactly like this. With or without what stands in front of it. */
export const isGiven = (page: string, known: string) =>
  known.includes(page.replace(/^(?:https?:\/\/(?:www\.)?|www\.|mailto:|tel:)/i, ''))
/** An address made up on the way can carry private words out, even by "reading", or by a picture that's only looked at. */
export const isMadeUp = (args: Record<string, unknown>, { known, hasRead }: Pick<Around, 'known' | 'hasRead'>) =>
  [...texts(args)].some(
    ([name, text]) =>
      (AN_ADDRESS.test(name) && text !== '' && !known.includes(text)) ||
      (hasRead && pagesIn(text).some((page) => !isGiven(page, known))),
  )

const NAMES_A_PLACE = /^(?:[a-z][a-z\d+.-]*:|[^\s/?#]+\.[^\s/?#.]+\.?(?:[/?#:]|$)|[^\s/?#]+\/)/i
/** What a browser goes to when it stands in its bar, instead of looking it up. Without "https" too, and a private word fits behind it. */
export const isAddress = (text: string) => NAMES_A_PLACE.test(text.trim())

/** What's known where this happens. */
type Read = {
  /** What came back from their apps in this job. */ read: unknown[]
  /** Of these only some fields were asked for. What isn't in there says nothing. */ partly?: Set<unknown>
  /** Their own address in each app that's connected. */ mine?: string[]
}
export type Around = Read & {
  /** Every word it was given, to see where an address comes from. */ known: string
  /** It has read what's private, or what others wrote. */ hasRead: boolean
}
/** `card`: it waits for their yes. `theirs`: it's never done for them, only made ready. */
export type May = 'go' | 'card' | 'theirs'
export function may({ is, inputs }: Sorted, args: Record<string, unknown>, around: Around): May {
  if (is === 'money' || is === 'lock') return 'theirs'
  if (isMadeUp(args, around)) return 'card'
  if (is === 'reads') return 'go'
  if (is === 'others' || is === 'gone') return 'card'
  const { read } = around
  return [...inputs.people, ...inputs.to].some((one) => isFilled(args[one])) ||
    inputs.changes.some((one) => !isAlone(args[one], around)) ||
    inputs.place.some((one) => !isOnlyTheirs(args[one], read))
    ? 'card'
    : 'go'
}
