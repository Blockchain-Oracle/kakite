import { linkName } from '@kakite/core/link/message'
// Links to a talk. Whoever has one can knock, and nobody comes in without its owner. What's kept is that there's a link, and nothing of the talk.
import { randomInt } from 'node:crypto'
import { and, eq, isNull, lt, sql } from 'drizzle-orm'
import { Fault } from '@kakite/core/faults'
import { LINK } from '@kakite/core/link/numbers'
import { isTalkCode, TALK_AT, type TalkLink } from '@kakite/core/link/says'
import { askedTooOften, isAskedTooOften } from './asks.ts'
import { db } from './db/index.ts'
import { people, talkLinks } from './db/schema.ts'
import { env } from './env.ts'
import { LINK_WORDS } from './link-words.ts'
import { hearingPassOf, isHearingPass } from './live-pass.ts'
import { hold, TALK_CHANNEL } from './turn.ts'

const HOUR_S = 3_600,
  DAY_MS = 24 * 3_600_000
/** Each talk needs one. */
const MADE = { window: HOUR_S, max: 30 }
/** Three words can be guessed by somebody who tries millions. One address looks for this many that aren't there, and then waits. */
const GUESSED = { window: HOUR_S, max: 60 }
/** Somebody who talks without a stop is heard again every few seconds, and several of them can be there. */
const HEARD_AGAIN = { window: HOUR_S, max: 1_500 }
const WORDS = 3,
  TRIES = 5

const newCode = () => Array.from({ length: WORDS }, () => LINK_WORDS[randomInt(LINK_WORDS.length)]).join('-')
type Row = typeof talkLinks.$inferSelect
const asLink = ({ code, madeAt }: Row): TalkLink => ({
  code,
  address: `${env.address}${TALK_AT}/${code}`,
  madeAt: madeAt.toISOString(),
  pass: hearingPassOf(code),
})
const openOf = (owner: string) => and(eq(talkLinks.owner, owner), isNull(talkLinks.endedAt))

/** The one they have open. */
export async function talkLinkOf(owner: string): Promise<TalkLink | undefined> {
  const [row] = await db().select().from(talkLinks).where(openOf(owner))
  return row && asLink(row)
}
/** One at a time. Asked twice, also by two of their devices at once, it's the same one. */
export async function makeTalkLink(whose: string): Promise<TalkLink> {
  const there = await talkLinkOf(whose)
  if (there) return there
  if (await askedTooOften(`talk-link:${whose}`, MADE)) throw new Fault('too-fast')
  return db().transaction(async (tx) => {
    const { id: owner } = await hold(tx, whose)
    const [now] = await tx.select().from(talkLinks).where(openOf(owner))
    if (now) return asLink(now)
    for (let i = 0; i < TRIES; i += 1) {
      const [row] = await tx
        .insert(talkLinks)
        .values({ code: newCode(), owner })
        .onConflictDoNothing({ target: talkLinks.code })
        .returning()
      if (row) return asLink(row)
    }
    throw new Fault('broke')
  })
}
/** Whoever is still in there hears it from the live line. */
export async function endTalkLink(owner: string, code: string) {
  await db().transaction(async (tx) => {
    const [ended] = await tx
      .update(talkLinks)
      .set({ endedAt: new Date() })
      .where(and(eq(talkLinks.code, code), openOf(owner)))
      .returning({ code: talkLinks.code })
    if (ended) await tx.execute(sql`select pg_notify(${TALK_CHANNEL}, ${ended.code})`)
  })
}

/* ---------- for whoever has the link ---------- */

/** `from`: whoever made it. Nothing at all: there never was one. */
export async function behindTalk(
  code: string,
): Promise<{ owner: string; isGuest: boolean; from?: string; isOver: boolean } | undefined> {
  if (!isTalkCode(code)) return undefined
  const [found] = await db()
    .select({ owner: talkLinks.owner, endedAt: talkLinks.endedAt, name: people.name, guest: people.isAnonymous })
    .from(talkLinks)
    .innerJoin(people, eq(people.id, talkLinks.owner))
    .where(eq(talkLinks.code, code))
  // Only the first name: a link can go further than they meant it to.
  const from = found && !found.guest ? linkName('talk', found.name) : undefined
  return (
    found && {
      owner: found.owner,
      isGuest: Boolean(found.guest),
      isOver: found.endedAt !== null,
      ...(from && { from }),
    }
  )
}
const guessedFrom = (address: string) => `talk-guess:${address}`
/** One more that wasn't there. `address`: where they ask from. It's forgotten with the count, within the hour. */
export const guessedWrong = (address: string) => askedTooOften(guessedFrom(address), GUESSED)
/** For somebody nobody knows yet. After too many wrong ones a right one says nothing either: `wait`. */
export async function findTalk(
  code: string,
  address: string,
): Promise<Awaited<ReturnType<typeof behindTalk>> | 'wait'> {
  if (await isAskedTooOften(guessedFrom(address), GUESSED)) return 'wait'
  return (await behindTalk(code)) ?? ((await guessedWrong(address)) ? 'wait' : undefined)
}

/** Who pays for it when a sentence of somebody in there is heard again: whoever let them in. */
export async function paysForHearing(code: string, pass: string) {
  const talk = isTalkCode(code) && isHearingPass(code, pass) ? await behindTalk(code) : undefined
  if (!talk || talk.isOver) throw new Fault('not-yours')
  if (await askedTooOften(`talk-hears:${code}`, HEARD_AGAIN)) throw new Fault('too-fast')
  return { id: talk.owner, guest: talk.isGuest }
}

/** Nobody waits for a month. And after it's over, the page says so for a while. */
export async function forgetTalkLinks(now: Date) {
  await db()
    .update(talkLinks)
    .set({ endedAt: now })
    .where(and(isNull(talkLinks.endedAt), lt(talkLinks.madeAt, new Date(now.getTime() - LINK.lastsDays * DAY_MS))))
  await db()
    .delete(talkLinks)
    .where(lt(talkLinks.endedAt, new Date(now.getTime() - LINK.saysSoDays * DAY_MS)))
}
