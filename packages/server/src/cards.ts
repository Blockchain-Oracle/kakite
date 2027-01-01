// The one way to a person's cards, and the one place where something is let out. A yes is for exactly what they saw, and it's used once.
// Every change here first holds the person's own row, like every change to their notes. So the yes, "Take it back" and the sending come one after the other, and only one of them can have it.
import { createHash } from 'node:crypto'
import { Fault } from '@kakite/core/faults'
import {
  gapsIn,
  HOLD_UP_TO_MS,
  isOld,
  LEAVES_AFTER_MS,
  UNDROP_WITHIN_MS,
  type AnAnswer,
  type Card,
  type Detail,
  type Reader,
  type Stands,
  type ToCards,
} from '@kakite/core/cards/card'
import { and, eq, inArray, isNull, lt, lte, or, sql } from 'drizzle-orm'
import { setTimeout as wait } from 'node:timers/promises'
import { v5 as linkedId, v7 as newId } from 'uuid'
import { z } from 'zod'
import { db, type Tx } from './db/index.ts'
import { cards, people } from './db/schema.ts'
import { learnFrom } from './memory.ts'
import { hold, tellDevices } from './turn.ts'
import { SaidNo, WAYS_OUT, type Leaving, type Ways } from './ways-out.ts'

type Row = typeof cards.$inferSelect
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
/** A computer that's awake and has Kakite open hears of it at once. */
const BEGINS_WITHIN_MS = 8_000
const DIDNT_BEGIN = 'Your computer didn’t answer, so nothing was pressed. Is it awake, with Kakite open?'
const HOW_ENDED = { there: 'sent', changed: 'sent', unsure: 'unsure', no: 'not-sent' } as const

/** An app that hasn't answered by now has had its time. */
const GIVES_UP_AFTER_MS = 60_000
/** Longer than any try can still be going on. The program that sent it stopped halfway. */
const LOST_AFTER_MS = 2 * GIVES_UP_AFTER_MS
/** We were away when it should have gone. It never goes out late by itself. */
const TOO_LATE_MS = 60_000
/** A lost acknowledgement, closed window or sleeping device must never leave a runnable send. */
const ACK_ALLOWANCE_MS = 5_000
const EXPIRES_AFTER_MS = LEAVES_AFTER_MS + HOLD_UP_TO_MS + ACK_ALLOWANCE_MS
const MOST_AT_ONCE = 20

export const printOf = ({ way, does, app, account, to, about, more, words, place }: On) =>
  createHash('sha256')
    .update(JSON.stringify([way, does, app, account, to, about, more, words, place]))
    .digest('base64url')

const WAITS: Stands[] = ['waiting', 'not-sent']
/** What they changed in one of the answers stays in it, so it's still there after looking at another one. */
const withThis = ({ answers, words: was }: Row, words: string) =>
  answers.some((one) => one.words === words)
    ? answers
    : answers.map((one) => (one.words === was ? { ...one, words } : one))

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
    ...(more.length && { more }),
    ...(row.way === HERE && {
      here: {
        device: String(place.device),
        holds: String(place.holds),
        ...(place.began === row.tries && { begun: true }),
      },
    }),
    ...(place.fixed === true && { fixed: true }),
    ...(why && { why }),
    ...(link && { link }),
    ...(WAITS.includes(stands) && row.answers.length > 1 && { answers: row.answers }),
    ...(draft?.id &&
      (draft.isTheirs || (WAITS.includes(stands) && draft.of === print)) && {
        draft: { ...(draft.link && { link: draft.link }), ...(draft.isTheirs && { isTheirs: true }) },
      }),
    ...(stands === 'counting' && leavesAt && { leavesIn: Math.max(0, leavesAt.getTime() - now) }),
    ...(stands === 'sending' && { sendingFor: now - stoodAt.getTime() }),
  }
}

type Turn = {
  find: (id: string) => Promise<Row | undefined>
  of: (id: string) => Promise<Row>
  write: (id: string, to: Partial<Row>) => Promise<Row>
  add: (row: typeof cards.$inferInsert) => Promise<Row>
  next: () => number
}

const one = ([row]: Row[]) => {
  if (!row) throw new Fault('not-yours')
  return row
}

/** Who that was is remembered in the same step. Whatever goes wrong there, that it went is still true, and is still saved. */
async function learns(tx: Tx, person: string, row: Row, next: () => number) {
  await tx
    .transaction((inside) => learnFrom(inside, person, row, next))
    .catch((error) => console.error('couldn’t remember who that was', error?.code))
}
/** Holds this person's row until all of it is saved, or none of it. */
async function inTurn<T>(whose: string, work: (turn: Turn) => Promise<T>): Promise<T> {
  return db().transaction(async (tx: Tx) => {
    const { n: before, id: person } = await hold(tx, whose)
    let n = before
    const done = await work({
      next: () => (n += 1),
      find: async (id) =>
        (
          await tx
            .select()
            .from(cards)
            .where(and(eq(cards.id, id), eq(cards.owner, person)))
        )[0],
      of: async (id) =>
        one(
          await tx
            .select()
            .from(cards)
            .where(and(eq(cards.id, id), eq(cards.owner, person))),
        ),
      write: async (id, to) => {
        const row = one(
          await tx
            .update(cards)
            .set({
              ...to,
              n: (n += 1),
              ...(to.stands && { stoodAt: new Date() }),
              ...(to.stands === 'sent' && { answers: [] }),
              ...((to.stands === 'sent' || to.stands === 'left') && { more: onlyTheirs }),
            })
            .where(and(eq(cards.id, id), eq(cards.owner, person)))
            .returning(),
        )
        if (to.stands === 'sent') await learns(tx, person, row, () => (n += 1))
        return row
      },
      add: async (row) =>
        one(
          await tx
            .insert(cards)
            .values({ ...row, owner: person })
            .returning(),
        ),
    })
    if (n > before) {
      await tx.update(people).set({ n }).where(eq(people.id, person))
      await tellDevices(tx, person)
    }
    return done
  })
}

/** What else stood in a window on their computer was only there for them to look at before the yes. Others may have written it, so it goes with the card's end. */
const onlyTheirs = sql`case when ${cards.way} = ${HERE} then '[]'::jsonb else ${cards.more} end`
const A_DAY_ON: Detail[] = [
  { name: 'Also there', is: 'This is from another day, so I don’t keep what else stood there. Look there first.' },
]
/** The same for every other one, a day later: thrown away, waiting, or nobody knows how it went. A yes from before that doesn't count any more, because they'd say it to something they can't see. */
export async function forgetWhatStoodThere() {
  const old = await db()
    .select({ id: cards.id })
    .from(cards)
    .where(
      and(
        eq(cards.way, HERE),
        inArray(cards.stands, [...WAITS, 'gone', 'unsure']),
        sql`${cards.more} not in ('[]'::jsonb, ${JSON.stringify(A_DAY_ON)}::jsonb)`,
        sql`${cards.stoodAt} < now() - interval '1 day'`,
      ),
    )
    .limit(MOST_OLD)
  for (const { id } of old)
    await itsTurn(id, async ({ of, write }) => {
      const row = await of(id)
      if (row.stands !== 'counting' && row.stands !== 'sending')
        await write(id, { more: A_DAY_ON, print: printOf({ ...row, more: A_DAY_ON }) })
    })
}
/** Each time it looks. */
const MOST_OLD = 200
/** Taking one out of an app's drafts, or putting one there. After that it's left alone. */
const MOST_TRIES = 3
/** It still lies in that app's own drafts, and it will be taken out there. */
const stillThere = sql`(${cards.draft} ? 'id' and coalesce(${cards.draft} ->> 'none', '') <> 'true' and coalesce((${cards.draft} ->> 'tries')::int, 0) < ${MOST_TRIES})`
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
const EMPTY = sql`(${cards.words} = '' and ${cards.place} - 'at' - 'as' = '{}'::jsonb and (${stillThere} or (${cards.place} = '{}'::jsonb and ${cards.draft} is null)))`
const FOR_GOOD_AFTER = '1 day'
/** Undo is there for a moment only. A day later nothing of what they threw away is left. */
export async function forgetThrownAway() {
  const old = await db()
    .select({ id: cards.id })
    .from(cards)
    .where(
      and(
        eq(cards.stands, 'gone'),
        sql`${cards.stoodAt} < now() - ${FOR_GOOD_AFTER}::interval`,
        sql`${EMPTY} is not true`,
      ),
    )
    .limit(MOST_OLD)
  for (const { id } of old)
    await itsTurn(id, async ({ of, write }) => {
      if ((await of(id)).stands === 'gone') await write(id, emptyCard() as unknown as Partial<Row>)
    })
}

/** What they saw when they looked themselves. */
const FOUND = { there: 'sent', 'not there': 'waiting', whatever: 'left' } as const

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

export const cardsOf = (person: string) => ({
  make: (all: NewCard[]) =>
    inTurn(person, async ({ add, next }) => {
      const made: Card[] = []
      for (const card of all) made.push(asCard(await add(newCard(person, next(), card))))
      return made
    }),

  /** What they did with a card, on any device. It says how each of them stands now, also when somebody else was first. */
  do: (asked: ToCards) =>
    inTurn(person, async ({ of, write, find, add, next }): Promise<Card[]> => {
      if (asked.do === 'yes') {
        const now = Date.now(),
          all: Row[] = []
        for (const { id, print, attempt } of asked.cards) {
          const row = await of(id)
          if (attempt !== undefined && (row.tries !== attempt || !WAITS.includes(row.stands)))
            throw new Fault('card-changed')
          // Said already, here or on another device. A second yes is the same yes.
          if (!WAITS.includes(row.stands)) {
            all.push(row)
            continue
          }
          if (row.print !== print) throw new Fault('card-changed')
          if (gapsIn({ words: row.words, fixed: row.place.fixed === true }).length) throw new Fault('card-gap')
          if (!asked.old && isOld(asCard(row), now)) throw new Fault('card-old')
          // No deadline the delivery worker can claim until this same attempt finishes on screen.
          all.push(await write(id, { stands: 'counting', leavesAt: null, tries: row.tries + 1, why: null }))
        }
        return all.map((row) => asCard(row, now))
      }
      if (asked.do === 'release' || asked.do === 'stop') {
        const now = Date.now(),
          all: Card[] = []
        for (const { id, print, attempt } of asked.cards) {
          const row = await of(id),
            elapsed = now - row.stoodAt.getTime()
          const matches = row.stands === 'counting' && !row.leavesAt && row.tries === attempt && row.print === print
          if (asked.do === 'stop') {
            all.push(asCard(matches ? await write(id, { stands: 'waiting' }) : row))
          } else {
            // The transaction rolls back the whole selection if even one approval is stale.
            if (!matches || elapsed < LEAVES_AFTER_MS || elapsed >= EXPIRES_AFTER_MS) throw new Fault('card-changed')
            all.push(asCard(await write(id, { leavesAt: new Date(now) })))
          }
        }
        return all
      }
      if (asked.do === 'back') {
        const all: Card[] = []
        for (const id of asked.ids) {
          const row = await of(id)
          all.push(asCard(row.stands === 'counting' ? await write(id, { stands: 'waiting', leavesAt: null }) : row))
        }
        return all
      }
      const row = await of(asked.id)
      if (asked.do === 'correct') {
        // A receipt is immutable. A correction can only reuse the original
        // connected account and destination, never a Mac button or old draft.
        if (
          row.stands !== 'sent' ||
          row.way !== 'app' ||
          row.does !== 'Send' ||
          row.print !== asked.print ||
          row.tries !== asked.attempt ||
          row.place.forgotten ||
          row.place.fixed ||
          !row.place.at ||
          !row.place.words ||
          !row.place.action ||
          !row.place.args ||
          row.words === asked.words
        )
          throw new Fault('card-changed')
        const id = linkedId('Kakite correction', row.id),
          previous = await find(id)
        if (previous) {
          if (
            previous.place.correctionOf !== row.id ||
            previous.words !== asked.words ||
            !WAITS.includes(previous.stands)
          )
            throw new Fault('card-changed')
          return [asCard(previous)]
        }
        const place: Row['place'] = { ...row.place, correctionOf: row.id }
        delete place.always
        delete place.signed
        delete place.automaticAttempt
        return [
          asCard(
            await add(
              newCard(person, next(), {
                id,
                way: row.way,
                does: row.does,
                to: row.to,
                more: row.more,
                words: asked.words,
                place,
                ...(row.account && { account: row.account }),
                ...(row.app && { app: row.app }),
                ...(row.about && { about: row.about }),
              }),
            ),
          ),
        ]
      }
      if (asked.do === 'clarify') {
        // Replace only this window's unreleased attempt. Even the earlier
        // client's pending release can no longer send either version.
        if (
          row.print !== asked.print ||
          row.tries !== asked.attempt ||
          row.does !== 'Send' ||
          row.place.fixed ||
          (asked.counting
            ? row.stands !== 'counting' || row.leavesAt || Date.now() - row.stoodAt.getTime() >= EXPIRES_AFTER_MS
            : !WAITS.includes(row.stands))
        )
          throw new Fault('card-changed')
        const place =
          asked.counting && automatic(row.place, row.tries)
            ? { ...row.place, automaticAttempt: row.tries + 1 }
            : row.place
        return [
          asCard(
            await write(row.id, {
              words: asked.words,
              answers: withThis(row, asked.words),
              place,
              print: printOf({ ...row, place, words: asked.words }),
              stands: asked.counting ? 'counting' : 'waiting',
              leavesAt: null,
              tries: row.tries + 1,
              why: null,
              changedAt: new Date(),
            }),
          ),
        ]
      }
      if (asked.do === 'change') {
        if (row.print !== asked.print || !WAITS.includes(row.stands) || row.place.fixed === true)
          throw new Fault('card-changed')
        return [
          asCard(
            await write(row.id, {
              words: asked.words,
              answers: withThis(row, asked.words),
              print: printOf({ ...row, words: asked.words }),
              stands: 'waiting',
              tries: row.tries + 1,
              why: null,
              changedAt: new Date(),
            }),
          ),
        ]
      }
      if (asked.do === 'drop') {
        if (asked.attempt !== undefined && row.tries !== asked.attempt) throw new Fault('card-changed')
        return [asCard(WAITS.includes(row.stands) ? await write(row.id, { stands: 'gone' }) : row)]
      }
      if (asked.do === 'begin' || asked.do === 'ended') {
        if (row.way !== HERE || row.place.device !== asked.device) throw new Fault('not-yours')
        const isAtIt = row.place.began === row.tries
        if (asked.do === 'begin') {
          if (row.stands !== 'sending' || isAtIt) throw new Fault('card-changed')
          return [asCard(await write(row.id, { place: { ...row.place, began: row.tries } }))]
        }
        const { is, why } = asked.how,
          counts = isAtIt ? ['sending', 'unsure'].includes(row.stands) : is === 'there' && row.stands === 'waiting'
        return [asCard(counts ? await write(row.id, { stands: HOW_ENDED[is], why: why ?? null }) : row)]
      }
      // Back to where somebody has to say yes, whatever it was before.
      if (asked.do === 'undrop')
        return [
          asCard(
            row.stands === 'gone' && row.words ? await write(row.id, { stands: 'waiting', tries: row.tries + 1 }) : row,
          ),
        ]
      return [asCard(row.stands === 'unsure' ? await write(row.id, { stands: FOUND[asked.found] }) : row)]
    }),
})

/* ---------- letting it out. The live program looks every half second ---------- */

type Ends = { stands: 'sent' | 'not-sent' | 'unsure'; why?: string; link?: string }

const automatic = (place: Row['place'], tries: number) =>
  place.always === true && (tries === 1 || place.automaticAttempt === tries)
const leaving = ({ id, tries, owner, to, about, words, account, place, print, draft }: Row): Leaving => ({
  automatic: automatic(place, tries),
  id: `${id}-${tries}`,
  owner,
  to,
  about,
  words,
  account,
  place,
  print,
  draft,
})

/** Whoever's it is by now: a guest may have signed in while it was on its way. Nothing happens when they deleted everything. `not` is who had it a moment ago, and doesn't any more. */
async function itsTurn<T>(id: string, work: (turn: Turn) => Promise<T>, not?: string): Promise<T | undefined> {
  const [its] = await db().select({ owner: cards.owner }).from(cards).where(eq(cards.id, id))
  if (!its || its.owner === not) return undefined
  return inTurn(its.owner, work).catch((error) => {
    if (error instanceof Fault && (error.code === 'who-is-this' || error.code === 'not-yours'))
      return itsTurn(id, work, its.owner)
    throw error
  })
}

/** "Sending" is saved before anybody is asked, so whatever happens next, it's never let out a second time for the same yes. */
const claim = (id: string) =>
  itsTurn(id, async ({ of, write }) => {
    const row = await of(id),
      late = row.leavesAt ? Date.now() - row.leavesAt.getTime() : -1
    if (row.stands !== 'counting') return undefined
    if (!row.leavesAt && Date.now() - row.stoodAt.getTime() >= EXPIRES_AFTER_MS)
      return void (await write(id, { stands: 'waiting' }))
    if (late < 0) return undefined
    if (late > TOO_LATE_MS)
      return void (await write(id, { stands: 'not-sent', leavesAt: null, why: 'I was away when it should have gone.' }))
    return write(id, { stands: 'sending', leavesAt: null })
  })

/** An answer from the app itself counts late too, as long as it wasn't let out again meanwhile. Without one, it only counts while we're still waiting. */
const settle = ({ id, tries }: Row, { stands, why = undefined, link = undefined }: Ends) =>
  itsTurn(id, async ({ of, write }) => {
    const now = await of(id),
      from: Stands[] = stands === 'sent' ? ['sending', 'unsure', 'left', 'waiting', 'not-sent'] : ['sending']
    if (now.tries === tries && from.includes(now.stands))
      await write(id, { stands, why: why ?? null, link: link ?? null })
  })

async function lookFor(row: Row, ways: Ways): Promise<Ends> {
  const found = await ways[row.way]?.look?.(leaving(row)).catch(() => undefined)
  return found ? { stands: 'sent', ...found } : { stands: 'unsure' }
}

/** It says itself that it begins, and how it ended. Both come in through the door above, so here it's only watched that it doesn't take too long. Holding the row, only one of "it began" and "it never did" can be true. The waiting never keeps a program alive that's otherwise done. */
async function byTheirComputer({ id, tries }: Row, givesUpAfter: number) {
  const unless = (hasBegun: boolean, to: Partial<Row>) =>
    itsTurn(id, async ({ of, write }) => {
      const now = await of(id)
      if (now.stands === 'sending' && now.tries === tries && (now.place.began === tries) === hasBegun)
        await write(id, to)
    })
  await wait(Math.min(BEGINS_WITHIN_MS, givesUpAfter), undefined, { ref: false })
  await unless(false, { stands: 'not-sent', why: DIDNT_BEGIN })
  await wait(Math.max(0, givesUpAfter - BEGINS_WITHIN_MS), undefined, { ref: false })
  await unless(true, { stands: 'unsure' })
}

async function letOut(id: string, ways: Ways, givesUpAfter: number) {
  const row = await claim(id)
  if (!row) return
  if (row.way === HERE) return byTheirComputer(row, givesUpAfter)
  const way = ways[row.way]
  if (!way) return settle(row, { stands: 'not-sent', why: 'I can’t reach that app any more.' })
  const { draft } = row
  if (draft?.id && way.drafts) {
    // Not knowing isn't "nothing changed": they may have sent it from there, and then it would go twice. Said once: after that they know, and their yes counts. But it's looked every time, because they can have sent it from there after being told.
    const cantLook = draft.told
      ? undefined
      : {
          why: `I couldn’t look if it’s still in your ${row.app ?? ''} drafts, so I haven’t sent it. If you didn’t send it from there, press Send once more.`,
          draft: { ...draft, told: true },
        }
    const found = await Promise.race([
      way.drafts.changed(leaving(row)).catch(() => cantLook),
      wait(LOOKS_FOR_MS, cantLook, { ref: false }),
    ])
    if (found) {
      await db().update(cards).set({ draft: found.draft }).where(eq(cards.id, id))
      return settle(row, { stands: 'not-sent', why: found.why })
    }
  }
  const answer = Promise.resolve()
    .then(() => way.go(leaving(row)))
    .then(
      (found): Ends => ({ stands: 'sent', ...found }),
      (error): Ends | undefined => (error instanceof SaidNo ? { stands: 'not-sent', why: error.message } : undefined),
    )
  const enough = new AbortController()
  const said = await Promise.race([
    answer,
    wait(givesUpAfter, undefined, { signal: enough.signal }).catch(() => undefined),
  ])
  enough.abort()
  await settle(row, said ?? (await lookFor(row, ways)))
  // It may still answer. Then nobody has to guess any more.
  if (!said) void answer.then((late) => (late?.stands === 'sent' ? settle(row, late) : undefined)).catch(() => {})
}

/** On their way right now. A program that's told to stop waits for these first. */
const going = new Set<Promise<unknown>>()
let isStopping = false
export const landAll = () => {
  isStopping = true
  return Promise.allSettled(going)
}

/* ---------- in the app's own drafts, while it waits ---------- */

/** They may still be picking another answer, or change a word. */
const RESTS_FOR_MS = 4_000
/** Not longer than this holds up what they said yes to. After that it asks them. */
const LOOKS_FOR_MS = 15_000
/** One of them at a time, and so often before it's left at that. */
const AT_IT_FOR_MS = 240_000,
  MOST_DRAFTS = 5
const waitsLong = (ms: number, since: typeof cards.changedAt | typeof cards.stoodAt) =>
  sql`${since} < now() - ${ms} * interval '1 millisecond'`
/** It lies there and shouldn't, or the other way round. */
const isDue = and(
  eq(cards.way, 'app'),
  eq(cards.does, 'Send'),
  sql`coalesce(${cards.draft} ->> 'none', '') <> 'true' and coalesce((${cards.draft} ->> 'tries')::int, 0) < ${MOST_TRIES} and coalesce((${cards.draft} ->> 'until')::timestamptz, now()) <= now()`,
  or(
    and(
      inArray(cards.stands, WAITS),
      waitsLong(RESTS_FOR_MS, cards.changedAt),
      waitsLong(RESTS_FOR_MS, cards.stoodAt),
      sql`${cards.draft} ->> 'of' is distinct from ${cards.print}`,
    ),
    and(eq(cards.stands, 'sent'), sql`${cards.draft} ? 'id'`),
    and(eq(cards.stands, 'gone'), waitsLong(UNDROP_WITHIN_MS, cards.stoodAt), sql`${cards.draft} ? 'id'`),
  ),
)
async function keepOne(id: string, ways: Ways) {
  const until = new Date(Date.now() + AT_IT_FOR_MS).toISOString()
  const [row] = await db()
    .update(cards)
    .set({
      draft: sql`coalesce(${cards.draft}, '{}'::jsonb) || jsonb_build_object('until', ${until}::text, 'tries', coalesce((${cards.draft} ->> 'tries')::int, 0) + 1)`,
    })
    .where(and(eq(cards.id, id), isDue))
    .returning()
  const way = row && ways[row.way]?.drafts
  if (!row || !way) return
  // Written down before one is put there. If this program stops right after, the next one knows that there may be one already.
  const begins = async () =>
    (
      await db()
        .update(cards)
        .set({ draft: { making: true, until, tries: row.draft?.tries ?? 1 } })
        .where(and(eq(cards.id, id), sql`${cards.draft} ->> 'until' = ${until}`))
        .returning({ id: cards.id })
    ).length > 0
  const now = await way.keep(leaving(row), WAITS.includes(row.stands), begins).catch(() => undefined)
  // Nobody knows what came of it. `tries` says how often it's tried, with a while between.
  // It took so long that another program is at it by now? Then only the one who knows what it's called there has something to say.
  if (now !== undefined)
    await itsTurn(id, async ({ of, write }) => {
      const current = await of(id)
      if (current.place.forgotten !== true && (current.draft?.until === until || now?.id))
        await write(id, { draft: now })
    })
}
/** Each by itself, beside everything else: an app that takes long holds nobody up. */
export async function keepDrafts(ways: Ways = WAYS_OUT) {
  const due = await db().select({ id: cards.id }).from(cards).where(isDue).orderBy(cards.changedAt).limit(MOST_DRAFTS)
  if (!isStopping)
    await Promise.all(
      due.map(({ id }) => {
        const its = keepOne(id, ways)
          .catch((error) => console.error('couldn’t keep a draft', error?.code))
          .finally(() => going.delete(its))
        going.add(its)
        return its
      }),
    )
}

/** Lets out everything whose five seconds are over. Each by itself: an app that takes a minute to answer holds nobody up. */
export async function sendDue({ ways = WAYS_OUT, givesUpAfter = GIVES_UP_AFTER_MS } = {}) {
  const abandoned = and(isNull(cards.leavesAt), lte(cards.stoodAt, new Date(Date.now() - EXPIRES_AFTER_MS)))
  const due = await db()
    .select({ id: cards.id })
    .from(cards)
    .where(and(eq(cards.stands, 'counting'), or(abandoned, lte(cards.leavesAt, new Date()))))
    .orderBy(cards.leavesAt)
    .limit(MOST_AT_ONCE)
  if (!isStopping)
    for (const { id } of due) {
      const out = letOut(id, ways, givesUpAfter)
        .catch((error) => console.error('couldn’t say where a card stands', error?.code))
        .finally(() => going.delete(out))
      going.add(out)
    }
}

/** The program that let these out stopped before it heard back. So it's looked where they are, and never sent again. */
export async function askAfterLost({ ways = WAYS_OUT, lostAfter = LOST_AFTER_MS } = {}) {
  const lost = await db()
    .select()
    .from(cards)
    .where(and(eq(cards.stands, 'sending'), lt(cards.stoodAt, new Date(Date.now() - lostAfter))))
    .limit(MOST_AT_ONCE)
  for (const row of lost) await settle(row, await lookFor(row, ways))
}
