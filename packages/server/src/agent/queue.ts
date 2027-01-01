// All jobs, and who works on which. The live program looks twice a second, and whenever something changed.
// All a job knows is in its row, and it's saved after every step. So it goes on after a wait of two days or a program that was stopped, and nothing is ever done twice.
import { UNDROP_WITHIN_MS } from '@kakite/core/cards/card'
import { asFault, whoseIs, type Fault } from '@kakite/core/faults'
import { and, asc, desc, eq, isNull, lt, lte, or, sql } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { itBroke, kindOf } from '../broke.ts'
import { connectedOf } from '../apps/connected.ts'
import { db } from '../db/index.ts'
import { cards, jobs, people } from '../db/schema.ts'
import { nowThere } from '../apps/what-came-back.ts'
import { FREE, inTurn, LATER, startsAnew, type Row } from '../kept/jobs.ts'
import { rememberedFor } from '../memory.ts'
import type { Item } from '../openai.ts'
import { textsOf } from '../ai/their-words.ts'
import { afterIt, beginAgain } from './again.ts'
import { MOST_KNOWN } from './change-in-app.ts'
import { saidIn } from './heard.ts'
import { next } from './loop.ts'
import { cardsNow } from './the-card.ts'
import { ownTool } from './tools/index.ts'
import { HOLDS_MS, MOST_AT_ONCE, NotOurs, Working } from './working.ts'

const KNOWN_FOR_DAYS = 60

const isFree = () => or(isNull(jobs.heldUntil), lt(jobs.heldUntil, new Date()))

/** Whoever holds it is the only one who works on it. */
async function claim(id: string, holder: string): Promise<Row | undefined> {
  const [row] = await db()
    .update(jobs)
    .set({ heldBy: holder, heldUntil: new Date(Date.now() + HOLDS_MS) })
    .where(and(eq(jobs.id, id), eq(jobs.stands, 'going'), isFree()))
    .returning()
  return row
}

/** What worked for them lately. Only names of actions, and never what was in them. */
async function knownTo(person: string) {
  const lately = await db()
    .select({ from: jobs.from })
    .from(jobs)
    .where(and(eq(jobs.owner, person), sql`${jobs.madeAt} > now() - ${`${KNOWN_FOR_DAYS} days`}::interval`))
    .orderBy(desc(jobs.madeAt))
    .limit(MOST_AT_ONCE)
  return [...new Set(lately.flatMap(({ from }) => [...(from.used ?? []), ...from.known]))].slice(0, MOST_KNOWN)
}

async function workOn(id: string) {
  const holder = newId(),
    first = await claim(id, holder)
  if (!first) return
  try {
    const said = [saidIn(first.heard as Item[]), ...first.saidSince].join('\n')
    const memory = rememberedFor(first.owner, said)
    const [[who], texts, apps, has] = await Promise.all([
      db().select().from(people).where(eq(people.id, first.owner)),
      textsOf(first.owner, memory),
      connectedOf(first.owner).catch(() => []),
      memory,
    ])
    if (!who) return
    const row =
      first.rounds || first.from.known.length
        ? first
        : { ...first, from: { ...first.from, known: await knownTo(first.owner) } }
    const target = row.from.example
    const available = target
      ? apps.filter((one) => one.id === target.id && one.n === target.n && one.works && one.may.reads !== 'never')
      : apps
    const working = new Working({
      row,
      holder,
      asker: { id: who.id, guest: Boolean(who.isAnonymous), name: who.isAnonymous ? '' : who.name },
      texts,
      apps: available,
      memory: { said, has },
      own: ownTool,
    })
    if (target && !available.length) {
      await working.save(() => ({
        stands: 'stuck',
        shows: { says: 'This account or its permissions changed. Choose it again under Apps.' },
        ...FREE,
      }))
      return
    }
    if (row !== first) await working.save(() => ({ from: row.from }))
    await cardsNow(working)
    // Signed in meanwhile, or two accounts of theirs became one: then it's picked up anew, with everything that person has.
    const isStillFor = async () =>
      (await db().select({ owner: jobs.owner }).from(jobs).where(eq(jobs.id, id)))[0]?.owner === who.id
    let isTheirs = true
    while (!landing.now && (isTheirs = await isStillFor()) && (await next(working))) {
      /* one step after the other */
    }
    if (landing.now || !isTheirs)
      await db()
        .update(jobs)
        .set(FREE)
        .where(and(eq(jobs.id, id), eq(jobs.heldBy, holder), eq(jobs.stands, 'going')))
  } catch (error) {
    if (error instanceof NotOurs) return
    const fault = asFault(error)
    if (fault.code === 'who-is-this' || fault.code === 'not-yours') return
    await inTurn(first.owner, async ({ of, write }) => {
      const now = await of(id)
      if (now.heldBy === holder && now.stands === 'going')
        await write(id, { stands: 'stuck', shows: { says: fault.says, again: fault.again }, ...FREE })
    }).catch(() => {})
    throw fault // for whoever runs Kakite
  } finally {
    if (first.from.routine) await afterIt(first.owner, id, first.from.routine)
  }
}

const going = new Map<string, Promise<unknown>>()
/** The program is being put down. What's going on is picked up by the next one. */
const landing = { now: false }
/** A program that's told to stop finishes the step it's at. The next one goes on from there. */
export const landJobs = () => {
  landing.now = true
  return Promise.allSettled(going.values())
}

/** Whoever runs Kakite sees it on their page. */
async function writeDown(fault: Fault) {
  const part = fault.code === 'broke' ? 'kakite' : whoseIs(fault.code),
    { code, at } = kindOf(fault.code === 'broke' ? fault.cause : fault)
  if (!part) return
  console.error('a job stopped:', part, code, at)
  await itBroke(part, code).catch(() => {})
}

/** Those that said they'd go on by themselves about now. What they read may be forgotten by then, so they're told again what it was. */
async function wake() {
  const due = await db()
    .select({ id: jobs.id, owner: jobs.owner })
    .from(jobs)
    .where(and(eq(jobs.stands, 'waits'), lte(jobs.wakesAt, new Date())))
    .limit(MOST_AT_ONCE)
  for (const { id, owner } of due)
    await inTurn(owner, async ({ of, write }) => {
      const now = await of(id),
        later = now.steps.find((step) => step.id.startsWith(LATER))?.says ?? now.asked,
        did = now.steps
          .filter(({ looks }) => !looks)
          .map(({ says, stands, link }) => `"${says}" (${stands}${link ? `, ${link}` : ''})`)
      if (now.stands !== 'waits' || !now.wakesAt || now.wakesAt > new Date()) return
      await write(id, {
        stands: 'going',
        wakesAt: null,
        steps: now.steps.filter((step) => !step.id.startsWith(LATER)),
        shows: {},
        forgotten: false,
        ...(now.forgotten && { from: startsAnew(now) }),
        rounds: 0,
        tookMs: 0,
        ...FREE,
        heard: [
          ...now.heard,
          {
            role: 'developer',
            content: `It's ${nowThere(new Date(), now.from.zone)} there now, the time you set. You said you would: "${later}".${did.length ? ` Done so far: ${did.join('; ')}.` : ''} They haven't said anything since, and may not be looking. Go on with it now.`,
          },
        ],
      })
    }).catch(() => {}) // Signed in meanwhile, or gone. The next look finds it.
}

export async function workDue() {
  if (landing.now) return
  // What waited for a yes goes on once none of its cards waits any more.
  await wake()
  await beginAgain()
  await db()
    .update(jobs)
    .set({
      stands: 'going',
      forgotten: false,
      from: sql`case when ${jobs.forgotten} then ${jobs.from} || jsonb_build_object('heardSince', now()) else ${jobs.from} end`,
      ...FREE,
    })
    .where(
      and(
        eq(jobs.stands, 'waits'),
        eq(jobs.gone, false),
        isNull(jobs.wakesAt),
        sql`not exists (select 1 from ${cards} where ${cards.group} = ${jobs.id} and (${cards.stands} in ('waiting', 'counting', 'sending', 'not-sent') or (${cards.stands} = 'gone' and ${cards.stoodAt} > now() - ${UNDROP_WITHIN_MS / 1_000} * interval '1 second')))`,
      ),
    )
  const due = await db()
    .select({ id: jobs.id })
    .from(jobs)
    .where(and(eq(jobs.stands, 'going'), eq(jobs.gone, false), isFree()))
    .orderBy(asc(jobs.stoodAt))
    .limit(MOST_AT_ONCE)
  for (const { id } of due)
    if (!going.has(id))
      going.set(
        id,
        workOn(id)
          .catch(writeDown)
          .finally(() => going.delete(id)),
      )
}
