// What a card is where it's saved, and what of it goes to a device. A yes is for exactly what its print stands for.
import { createHash } from 'node:crypto'
import type { AnAnswer } from '@kakite/core/asking/an-answer'
import type { Card, Detail, Reader, Stands } from '@kakite/core/cards/card'
import type { Moved } from '@kakite/core/day/moved'
import type { Waiting } from '@kakite/core/inbox/awaits'
import { sql } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { z } from 'zod'
import { cards } from '../db/schema.ts'

export type Row = typeof cards.$inferSelect
type On = Pick<Row, 'way' | 'does' | 'app' | 'account' | 'to' | 'about' | 'more' | 'words' | 'place'>
export type NewCard = {
  id?: string
  group?: string
  way: string
  does?: string
  app?: string
  account?: string
  to: Reader[]
  about?: string
  /** What else they'll see, like the day and the place. */ more?: Detail[]
  words: string
  answers?: AnAnswer[]
  /** With `fixed` in it, its words can't be changed on the card. */ place?: Record<string, unknown>
}

/** The way out that's a window on their own computer. It presses, and we only say that it may. */
export const HERE = 'here'

export const printOf = ({ way, does, app, account, to, about, more, words, place }: On) =>
  createHash('sha256')
    .update(JSON.stringify([way, does, app, account, to, about, more, words, place]))
    .digest('base64url')

/** Nothing of it has left, and a yes still counts. */
export const WAITS: Stands[] = ['waiting', 'not-sent']

// An app connection can be reused after a different account signs in.
// Scope by the sign-in on the original receipt. Keep its private fields here.
const mailbox = z.email()
// Older receipts predate the list of destination fields. Only consider
// unambiguous addressing fields, never subjects, body text or channel names.
const mailField = /^(?:to|recipient_email|extra_recipients|cc|bcc)$/i
function singleDestination({ args, destinations }: Row['place']) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) return
  const values = Object.entries(args)
    .filter(([name]) => mailField.test(name) || (Array.isArray(destinations) && destinations.includes(name)))
    .flatMap(([, value]) => (Array.isArray(value) ? value : [value]))
    .filter((value) => value != null && value !== '')
  if (values.length !== 1 || typeof values[0] !== 'string') return
  const raw = values[0].trim()
  const address = /^[^<>@]+<([^<>]+)>$/.exec(raw)?.[1] ?? raw
  return mailbox.safeParse(address).data
}

function correspondenceOf({ owner, way, stands, does, to, place, app }: Row) {
  if (way !== 'app' || stands !== 'sent' || does !== 'Send' || to.length !== 1) return
  const [reader] = to
  if (!reader || reader.found) return
  const address = singleDestination(place)
  const { at, as, logo = app } = place
  if (!address || address.toLowerCase() !== (reader.address ?? reader.name).toLowerCase()) return
  if (typeof at !== 'string' || !at || typeof logo !== 'string' || !logo) return
  if (!as || typeof as !== 'object' || !('at' in as) || typeof as.at !== 'string' || !as.at) return
  return createHash('sha256')
    .update(JSON.stringify([owner, logo, at, as.at, address]))
    .digest('base64url')
}

/** What lies with the words: the other answers Kakite offered, or their own said warmer or shorter. Never both. */
function waysOrAnswers(all: Row['answers']): Pick<Card, 'answers' | 'ways'> {
  const ways = all.flatMap(({ way, words, english }) => (way ? [{ way, words, ...(english && { english }) }] : []))
  return ways.length ? { ways } : { answers: all }
}
export function asCard(row: Row, now = Date.now()): Card {
  const {
    id,
    n,
    group,
    does,
    app,
    account,
    to,
    about,
    more,
    words,
    place,
    print,
    draft,
    stands,
    leavesAt,
    why,
    link,
    madeAt,
    changedAt,
    stoodAt,
  } = row
  const correspondence = correspondenceOf(row)
  return {
    ...(correspondence && { correspondence }),
    ...(typeof place.correctionOf === 'string' && { correctionOf: place.correctionOf }),
    ...(place.forgotten === true && { forgotten: true }),
    id,
    n,
    attempt: row.tries,
    does,
    to,
    words,
    print,
    stands,
    madeAt: madeAt.toISOString(),
    changedAt: changedAt.toISOString(),
    stoodAt: stoodAt.toISOString(),
    ...(group && { group }),
    ...(app && { app }),
    ...(typeof place.logo === 'string' && { logo: place.logo }),
    ...(place.always === true && stands === 'waiting' && row.tries === 0 && { always: Number(place.signed ?? 0) }),
    ...(account && { account }),
    ...(about && { about }),
    ...(stands === 'not-sent' && place.refused === row.tries && { refused: true }),
    ...(typeof place.asked === 'string' && { asked: place.asked }),
    ...(place.moved !== undefined && { moved: place.moved as Moved }),
    ...(typeof place.awaits === 'object' &&
      stands === 'sent' && { awaits: { ...place.awaits, at: String(place.at), thread: String(place.thread) } }),
    ...(more.length && { more }),
    ...(row.way === HERE && {
      here: {
        device: String(place.device),
        holds: String(place.holds),
        ...(place.began === row.tries && { begun: true }),
        ...(place.inBox === true && { inBox: true }),
        ...(place.isSeen === true && { isSeen: true }),
      },
    }),
    ...(place.fixed === true && { fixed: true }),
    ...(place.kind === 'gone' && { forGood: true }),
    ...(why && { why }),
    ...(link && { link }),
    ...(WAITS.includes(stands) && row.answers.length > 1 && waysOrAnswers(row.answers)),
    ...(stands === 'not-sent' && draft?.gone && { draft: { isGone: true } }),
    ...(stands === 'sent' && draft?.sent && { sentThere: draft.sent }),
    ...(draft?.id &&
      (draft.isTheirs || (WAITS.includes(stands) && draft.of === print)) && {
        draft: { ...(draft.link && { link: draft.link }), ...(draft.isTheirs && { isTheirs: true }) },
      }),
    ...(stands === 'counting' && leavesAt && { leavesIn: Math.max(0, leavesAt.getTime() - now) }),
    ...(stands === 'sending' && { sendingFor: now - stoodAt.getTime() }),
  }
}

/** Only our own code makes a card, from a job of theirs. */
export function newCard(
  owner: string,
  n: number,
  {
    id = newId(),
    group,
    way,
    does = 'Send',
    app,
    account,
    to,
    about,
    more = [],
    words,
    answers = [],
    place = {},
  }: NewCard,
): typeof cards.$inferInsert {
  const on = { way, does, app: app ?? null, account: account ?? null, to, about: about ?? null, more, words, place }
  return { id, owner, group: group ?? null, n, ...on, answers, print: printOf(on) }
}

/** Taking one out of an app's drafts, or putting one there. After that it's left alone. */
export const MOST_TRIES = 3
/** It still lies in that app's own drafts, and it will be taken out there. */
export const stillThere = sql`(${cards.draft} ? 'id' and coalesce(${cards.draft} ->> 'none', '') <> 'true' and coalesce((${cards.draft} ->> 'tries')::int, 0) < ${MOST_TRIES})`
/** Thrown away for good: only its number stays, so that their other devices hear about it. And as long as it has to be taken out of that app's drafts, in which account that is. Never a word of it. */
export const emptyCard = () => ({
  words: '',
  about: null,
  to: [],
  more: [],
  answers: [],
  link: null,
  why: null,
  app: null,
  account: null,
  print: '',
  place: sql`case when ${stillThere} then jsonb_strip_nulls(jsonb_build_object('at', ${cards.place} -> 'at', 'as', ${cards.place} -> 'as')) else '{}'::jsonb end`,
  draft: sql`case when ${stillThere} then ${cards.draft} end`,
})

/** What's waited for on it, if anything is. */
export const awaitsOf = ({ place }: Pick<Row, 'place'>) => place.awaits as Waiting | undefined
/** Nobody has answered it yet. Without `awaits` nobody waits for an answer any more. */
export function withAwaits({ awaits: _, ...place }: Row['place'], awaits?: Waiting): Row['place'] {
  return { ...place, ...(awaits && { awaits }) }
}
