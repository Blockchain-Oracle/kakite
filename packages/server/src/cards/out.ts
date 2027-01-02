// The one place where something is let out, and never twice for the same yes. The live program looks every half second.
import { type Row, HERE, awaitsOf, withAwaits } from './row.ts'
import { itsTurn } from './turn.ts'
import { EXPIRES_AFTER_MS, automatic } from './yes.ts'
import { type Stands } from '@kakite/core/cards/card'
import { awaitsAnswer } from '@kakite/core/inbox/awaits'
import { and, eq, isNull, lt, lte, or } from 'drizzle-orm'
import { setTimeout as wait } from 'node:timers/promises'
import { db } from '../db/index.ts'
import { cards } from '../db/schema.ts'
import type { Changed, Draft } from '../drafts.ts'
import { Refused, SaidNo, WAYS_OUT, type Leaving, type Ways } from '../ways-out.ts'

/** Not longer than this holds up what they said yes to. After that it asks them. */
const LOOKS_FOR_MS = 15_000
/** A computer that's awake and has Kakite open hears of it at once. */
const BEGINS_WITHIN_MS = 8_000
const DIDNT_BEGIN = 'Your computer didn’t answer, so nothing was pressed. Is it awake, with Kakite open?'

/** An app that hasn't answered by now has had its time. */
const GIVES_UP_AFTER_MS = 60_000
/** Longer than any try can still be going on. The program that sent it stopped halfway. */
const LOST_AFTER_MS = 2 * GIVES_UP_AFTER_MS
/** We were away when it should have gone. It never goes out late by itself. */
const TOO_LATE_MS = 60_000

const MOST_AT_ONCE = 20

type Ends = { stands: 'sent' | 'not-sent' | 'unsure'; why?: string; link?: string; thread?: string; refused?: boolean }

export const leaving = ({ id, tries, owner, to, about, words, account, place, print, draft }: Row): Leaving => ({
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
const settle = (
  { id, tries }: Row,
  { stands, why = undefined, link = undefined, thread = undefined, refused = false }: Ends,
  draft?: Draft,
) =>
  itsTurn(id, async ({ of, write, beside }) => {
    const now = await of(id),
      from: Stands[] = stands === 'sent' ? ['sending', 'unsure', 'left', 'waiting', 'not-sent'] : ['sending']
    if (now.tries !== tries || !from.includes(now.stands)) return
    const waits = thread !== undefined && waitsForIt(now),
      others = waits ? (await beside(now)).filter((one) => isAskedToo(one, now)) : []
    for (const one of others) {
      const its = awaitsOf(one)
      if (its && !its.many) await write(one.id, { place: withAwaits(one.place, { ...its, many: true }) })
    }
    await write(id, {
      stands,
      why: why ?? null,
      link: link ?? null,
      ...(draft && { draft }),
      ...((refused || thread) && {
        place: {
          ...now.place,
          ...(refused && { refused: tries }),
          ...(thread && { thread, ...(waits && { awaits: others.length ? { many: true } : {} }) }),
        },
      }),
    })
  })

/** From now on somebody waits for what they say to it. Asked once more already, nobody is asked a third time. */
const waitsForIt = ({ to, words, does, place }: Row) =>
  does === 'Send' && place.again !== true && awaitsAnswer({ to, words, logo: place.logo })

/** The same question to somebody else, at the same time. Then it's told when all of them have answered. */
const isAskedToo = ({ words, stands }: Row, its: Row) =>
  words === its.words && ['counting', 'sending', 'sent'].includes(stands)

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
    const cantLook: Changed | undefined = draft.told
      ? undefined
      : {
          why: `I couldn’t look if it’s still in your ${row.app ?? ''} drafts, so I haven’t sent it. If you didn’t send it from there, press Send once more.`,
          draft: { ...draft, told: true },
        }
    const found = await Promise.race([
      way.drafts.changed(leaving(row)).catch(() => cantLook),
      wait(LOOKS_FOR_MS, cantLook, { ref: false }),
    ])
    // Sent from there by themselves already, or it waits for what they say to this.
    if (found) return settle(row, found.why ? { stands: 'not-sent', why: found.why } : { stands: 'sent' }, found.draft)
  }
  const answer = Promise.resolve()
    .then(() => way.go(leaving(row)))
    .then(
      (found): Ends => ({ stands: 'sent', ...found }),
      (error): Ends | undefined =>
        error instanceof SaidNo
          ? { stands: 'not-sent', why: error.message, refused: error instanceof Refused }
          : undefined,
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
export const going = new Set<Promise<unknown>>()
export let isStopping = false
export const landAll = () => {
  isStopping = true
  return Promise.allSettled(going)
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
