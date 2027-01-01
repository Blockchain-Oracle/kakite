// The one way to a person's things. Everything asked here is asked for one owner, so nobody can see or change what isn't theirs.
import { isDeepStrictEqual } from 'node:util'
import { and, asc, desc, eq, gt, inArray, isNull, notInArray, sql } from 'drizzle-orm'
import { Fault } from '@kakite/core/faults'
import { FREE_BEFORE_SIGN_IN } from '@kakite/core/limits'
import { isDueKind } from '@kakite/core/kept/due'
import { isLookout, lookoutOf, meetCame } from '@kakite/core/kept/lookout'
import { isRoutine, meet, routineOf } from '@kakite/core/kept/routine'
import { MOST_MARKS, type Change, type Kind, type News, type Thing } from '@kakite/core/kept/thing'
import { db, type Tx } from './db/index.ts'
import { asCard, printOf } from './cards/row.ts'
import { FORGOTTEN } from './apps/connected.ts'
import { asApp } from './apps/row.ts'
import {
  accounts,
  cards,
  codes,
  connected,
  files,
  goneSince,
  jobs,
  joined,
  people,
  sessions,
  shared,
  talkLinks,
  things,
  used,
} from './db/schema.ts'
import { asFile } from './files.ts'
import { asJob } from './kept/jobs.ts'
import { bringForgotten, isRemembered, mayStay } from './memory.ts'
import { hold, nowOf, TALK_CHANNEL, tellDevices } from './turn.ts'

/** There's never a second one of these beside the first. */
const isOnlyOnce = (one: Change) => isRemembered(one.kind) || isDueKind(one) || isOurs(one)
/** Our server changes it too: when it ran, or that somebody wrote. That's no newer wish of theirs. */
const isOurs = (one: Pick<Change, 'kind'>) => isRoutine(one) || isLookout(one)
/** What our server wrote into it meanwhile stays, and the rest is as they want it now. */
const met = (there: Row, late: Change): Change['body'] =>
  isRoutine(late)
    ? meet(routineOf(there), routineOf(late))
    : isLookout(late) && !late.gone
      ? meetCame(lookoutOf(there), lookoutOf(late))
      : late.body

const MOST_AT_ONCE = 500
/** A kept talk can be a whole evening, so what goes out at once is counted in letters too. One goes always. */
const MOST_LETTERS_AT_ONCE = 4_000_000

type Row = typeof things.$inferSelect

const newest = ({ marks, id }: Row) => marks.at(-1) ?? id

/** What one change does, now that we know what's there. Clocks have no say in it: they can be wrong. */
function whatNow(
  { mark, saw, gone, words, body, kind }: Change,
  there: Row | undefined,
): 'write' | 'leave' | 'keep both' {
  if (!there) return 'write'
  if (there.marks.includes(mark)) return 'leave'
  if (saw.includes(newest(there))) return 'write'
  // It was made without knowing about a newer change. Deleted stays deleted, and a newer change is never deleted unseen.
  if (there.gone) return 'leave'
  if (gone) return isOurs({ kind }) ? 'write' : 'leave'
  return words === there.words && isDeepStrictEqual(body, there.body) ? 'leave' : 'keep both'
}

const asThing = (row: Row): Thing => ({
  id: row.id,
  mark: newest(row),
  kind: row.kind as Thing['kind'],
  words: row.words,
  body: row.body,
  n: row.n,
  gone: row.gone,
  madeAt: row.madeAt.toISOString(),
  changedAt: row.changedAt.toISOString(),
})
/** A thing the way a device has it, to change it from here. */
export const asChange = ({ id, marks, kind, words, body, madeAt }: Row): Change => ({
  id,
  mark: marks.at(-1) ?? id,
  saw: marks.slice(0, -1),
  kind: kind as Kind,
  words,
  body,
  madeAt: madeAt.toISOString(),
  gone: false,
})

export function thingsOf(whose: string) {
  return {
    /** Everything that changed after number `after`. */
    async since(after: number): Promise<News> {
      // They share one count. So it's cut where the first of the lists was cut, or something could be missed.
      const [rows, waiting, doing, theirs, made] = await db().transaction(
        async (tx) =>
          [
            await tx
              .select()
              .from(things)
              .where(and(eq(things.owner, whose), gt(things.n, after)))
              .orderBy(asc(things.n))
              .limit(MOST_AT_ONCE),
            await tx
              .select()
              .from(cards)
              .where(and(eq(cards.owner, whose), gt(cards.n, after)))
              .orderBy(asc(cards.n))
              .limit(MOST_AT_ONCE),
            await tx
              .select()
              .from(jobs)
              .where(and(eq(jobs.owner, whose), gt(jobs.n, after)))
              .orderBy(asc(jobs.n))
              .limit(MOST_AT_ONCE),
            await tx
              .select()
              .from(connected)
              .where(and(eq(connected.owner, whose), gt(connected.n, after)))
              .orderBy(asc(connected.n))
              .limit(MOST_AT_ONCE),
            await tx
              .select()
              .from(files)
              .where(and(eq(files.owner, whose), gt(files.n, after)))
              .orderBy(asc(files.n))
              .limit(MOST_AT_ONCE),
          ] as const,
        { isolationLevel: 'repeatable read', accessMode: 'read only' },
      )
      const all = [...rows, ...waiting, ...doing, ...theirs, ...made]
          .map(({ n }) => n)
          .toSorted((a, b) => a - b)
          .slice(0, MOST_AT_ONCE),
        fits = all.at(-1) ?? after
      let letters = 0
      const tooMuch = rows.find((row, i) => {
          letters += row.words.length + (row.kind === 'talk' ? JSON.stringify(row.body).length : 0)
          return i > 0 && letters > MOST_LETTERS_AT_ONCE
        }),
        n = tooMuch ? Math.min(fits, tooMuch.n - 1) : fits
      return {
        person: whose,
        n,
        more: all.length === MOST_AT_ONCE || n < fits,
        things: rows.filter((row) => row.n <= n).map(asThing),
        cards: waiting.filter((row) => row.n <= n).map((row) => asCard(row)),
        jobs: doing.filter((row) => row.n <= n).map(asJob),
        apps: theirs.filter((row) => row.n <= n).map(asApp),
        files: made.filter((row) => row.n <= n).map(asFile),
      }
    },

    /** Saves all of these or none, and says how each of them stands now. */
    async save(changes: Change[]): Promise<Thing[]> {
      return db().transaction(async (tx) => {
        const me = await hold(tx, whose),
          person = me.id
        const there = new Map(
          (
            await tx
              .select()
              .from(things)
              .where(
                inArray(
                  things.id,
                  changes.flatMap(({ id, mark }) => [id, mark]),
                ),
              )
          ).map((row) => [row.id, row]),
        )
        if ([...there.values()].some(({ owner }) => owner !== person)) throw new Fault('not-yours')

        // The first three are free, for anyone. After that a guest is asked who they are, and nothing they made is taken away.
        // A name to spell right or a text to keep isn't one of them: that's them helping Kakite.
        // Deleted before the database was brought back from a copy that didn't know it. This device never heard of that.
        const fresh = changes.flatMap(({ id }) => (there.has(id) ? [] : [id])),
          since = new Set(
            fresh.length
              ? (await tx.select({ id: goneSince.id }).from(goneSince).where(inArray(goneSince.id, fresh))).map(
                  ({ id }) => id,
                )
              : [],
          )
        const made = new Set(
          changes
            .filter(({ id, gone, kind }) => kind === 'note' && !gone && !there.has(id) && !since.has(id))
            .map(({ id }) => id),
        ).size
        if (made && me.guest && me.worked + made > FREE_BEFORE_SIGN_IN) throw new Fault('sign-in-first')

        const ids = new Set(changes.map(({ id }) => id))
        /** What counts: a note, and a whole talk as one. A note that went again before anything was made of it doesn't, unless it became a job: that was a timer, a saved text, "make it shorter", or something that was read wrong. */
        const tries = async (rows: Row[]) => {
          const all = rows.filter(({ id }) => ids.has(id)),
            went = all
              .filter(({ kind, gone, marks }) => kind === 'note' && gone && marks.length <= 2)
              .map(({ id }) => id)
          const asJobs = new Set(
            went.length
              ? (
                  await tx
                    .select({ note: sql<string>`${jobs.from} ->> 'note'` })
                    .from(jobs)
                    .where(and(eq(jobs.owner, person), inArray(sql`${jobs.from} ->> 'note'`, went)))
                ).map(({ note }) => note)
              : [],
          )
          return all.filter(
            ({ id, kind }) => kind === 'talk' || (kind === 'note' && (!went.includes(id) || asJobs.has(id))),
          ).length
        }
        const before = await tries([...there.values()])
        let { n } = me
        const now = new Map<string, Row>()
        const write = async (id: string, change: Change) => {
          const { mark, kind, words, body, madeAt } = change,
            stays = !isRemembered(kind) || (await mayStay(tx, person, there.get(id), change)),
            gone = change.gone || !stays
          if (!stays && there.has(id)) return
          const holds = {
            n: ++n,
            changedAt: new Date(),
            gone,
            words: gone ? '' : words,
            body: gone ? {} : body,
            marks: [...(there.get(id)?.marks ?? []), mark].slice(-MOST_MARKS),
          }
          const [row] = await tx
            .insert(things)
            .values({ id, owner: person, kind, madeAt: new Date(madeAt), ...holds })
            .onConflictDoUpdate({ target: things.id, set: holds, setWhere: eq(things.owner, person) })
            .returning()
          if (!row) throw new Fault('not-yours')
          there.set(id, row)
        }
        for (const change of changes) {
          const { id, mark } = change,
            does = whatNow(change, there.get(id))
          if (does === 'write') await write(id, since.has(id) ? { ...change, gone: true } : change)
          // Changed in two places: the late one goes beside it, under its own name, so sending it again can't make a third.
          // Of what's remembered there's never a second one: the newer word is the true one, and what was forgotten stays that. And nobody wants to be woken twice at seven.
          if (does === 'keep both' && isOnlyOnce(change)) {
            const row = there.get(id)
            if (row && !row.gone) await write(id, { ...change, body: met(row, change) })
          } else if (does === 'keep both' && !there.has(mark)) await write(mark, change)
          for (const one of [id, mark]) {
            const row = there.get(one)
            if (row) now.set(one, row)
          }
        }
        if (n > me.n) {
          await tx
            .update(people)
            .set({ n, worked: Math.max(0, me.worked + (await tries([...there.values()])) - before) })
            .where(eq(people.id, person))
          await tellDevices(tx, person)
        }
        return [...now.values()].map(asThing)
      })
    },
  }
}

/** More than this many names and ways together, and the oldest aren't looked at when something is written. */
export const MOST_KNOWN = 300
/** Everything of these kinds, newest first. Without `most` it's really all of them. */
export function ofKinds(person: string, kinds: Kind[], most?: number) {
  const all = db()
    .select({ kind: things.kind, words: things.words, body: things.body })
    .from(things)
    .where(and(eq(things.owner, person), eq(things.gone, false), inArray(things.kind, kinds)))
    .orderBy(desc(things.n))
    .$dynamic()
  return most === undefined ? all : all.limit(most)
}

/** Something worked that leaves nothing behind to count: an answer about what's in front of them. */
export const oneMore = (person: string) =>
  db()
    .update(people)
    .set({ worked: sql`${people.worked} + 1` })
    .where(eq(people.id, nowOf(person)))

/** What the sign-in library calls a code to sign in. */
export const codeNameOf = (email: string) => `sign-in-otp-${email.toLowerCase()}`

/** Both may have a link to a talk open, and it's one at a time. The newest stays: that's the one they've just given somebody. A guest who signs in may be in a talk this very moment, so then it's theirs. The live line hears about each, and looks what became of it. */
async function moveTalkLinks(tx: Tx, from: string, to: string, isGuest: boolean) {
  const open = await tx
      .select({ code: talkLinks.code, owner: talkLinks.owner })
      .from(talkLinks)
      .where(and(inArray(talkLinks.owner, [from, to]), isNull(talkLinks.endedAt)))
      .orderBy(desc(talkLinks.madeAt)),
    stays = (isGuest && open.find(({ owner }) => owner === from)) || open[0]
  for (const one of open) {
    if (one !== stays) await tx.update(talkLinks).set({ endedAt: new Date() }).where(eq(talkLinks.code, one.code))
    await tx.execute(sql`select pg_notify(${TALK_CHANNEL}, ${one.code})`)
  }
  await tx.update(talkLinks).set({ owner: to }).where(eq(talkLinks.owner, from))
}

/** The same account in the same app twice is one too many. The key of the one that ends is given back, and what waits to go out through it goes out through the other one. */
async function oneOfEachApp(tx: Tx, from: string, to: string) {
  const { rows: twice } = await tx.execute<{ was: string; is: string }>(
    sql`select g.id as was, min(t.id::text) as is from ${connected} g join ${connected} t on t.owner = ${to} and not t.gone and t.stands = 'works' and t.app = g.app and t.who = g.who where g.owner = ${from} and not g.gone group by g.id`,
  )
  for (const { was, is } of twice) {
    await tx.update(connected).set(FORGOTTEN).where(eq(connected.id, was))
    for (const row of await tx
      .select()
      .from(cards)
      .where(
        and(
          eq(cards.owner, from),
          notInArray(cards.stands, ['sent', 'left', 'gone']),
          sql`${cards.place} ->> 'at' = ${was}`,
        ),
      )) {
      const place = { ...row.place, at: is }
      await tx
        .update(cards)
        .set({ place, print: printOf({ ...row, place }) })
        .where(eq(cards.id, row.id))
    }
  }
}

/** Everything of one goes to the other in one step, with new numbers in that one's own count, and the first one ends. Either a guest who signed in, or another account of theirs: `together.ts`. */
export async function bringTogether(from: string, person: string) {
  if (from === person) return 0
  return db().transaction(async (tx) => {
    // Always locked in the same order, so two devices signing in at once can't block each other.
    const both = await tx
      .select({
        id: people.id,
        n: people.n,
        worked: people.worked,
        ways: people.ways,
        name: people.name,
        email: people.email,
        isGuest: people.isAnonymous,
      })
      .from(people)
      .where(inArray(people.id, [from, person]))
      .orderBy(asc(people.id))
      .for('update')
    const [other, to] = [from, person].map((id) => both.find((row) => row.id === id))
    if (!other || !to) throw new Fault('who-is-this')
    await oneOfEachApp(tx, from, person)
    const theirs = (
      await Promise.all(
        [things, cards, jobs, connected, files].map(async (table) =>
          (await tx.select({ id: table.id, n: table.n }).from(table).where(eq(table.owner, from))).map((row) => ({
            ...row,
            table,
          })),
        ),
      )
    )
      .flat()
      .toSorted((a, b) => a.n - b.n)
    for (const [i, { id, table }] of theirs.entries())
      await tx
        .update(table)
        .set({ owner: person, n: to.n + i + 1 })
        .where(eq(table.id, id))
    await tx.update(used).set({ person, ofGuest: false }).where(eq(used.person, from))
    await moveTalkLinks(tx, from, person, other.isGuest)
    await bringForgotten(tx, from, person)
    await tx.update(joined).set({ now: person }).where(eq(joined.now, from))
    // Remembered for a guest too: what's still being done for them finds them, and when they delete everything, no copy brings the guest back.
    await tx
      .insert(joined)
      .values({ person: from, email: other.isGuest ? null : other.email.toLowerCase(), now: person })
    if (!other.isGuest) {
      await tx.update(shared).set({ owner: person }).where(eq(shared.owner, from))
      // Both ways in open this one from now on, and no device of theirs is signed out by it.
      await tx.update(accounts).set({ userId: person }).where(eq(accounts.userId, from))
      await tx.update(sessions).set({ userId: person }).where(eq(sessions.userId, from))
      await tx.delete(codes).where(eq(codes.identifier, codeNameOf(other.email)))
    }
    await tx
      .update(people)
      .set({
        n: to.n + theirs.length,
        worked: to.worked + other.worked,
        ways: { ...other.ways, ...to.ways },
        ...(!to.name && !other.isGuest && { name: other.name }),
      })
      .where(eq(people.id, person))
    // The first one ends here, in the same step. Something it still sends now finds nobody, so it stays on that device and comes along next.
    await tx.delete(people).where(eq(people.id, from))
    await tellDevices(tx, person)
    await tellDevices(tx, from)
    return theirs.length
  })
}
