import { linkName } from '@kakite/core/link/message'
// Links to something signed. Whoever has the code can watch it, and only its owner can make one or take it back.
import { randomBytes } from 'node:crypto'
import { and, count, desc, eq, isNull, lt } from 'drizzle-orm'
import { Fault } from '@kakite/core/faults'
import {
  MOST_SHARED,
  MOST_SHARED_SECONDS,
  SHARED_AT,
  type Behind,
  type Shared,
  type ToShare,
} from '@kakite/core/kept/shared'
import { partsOf, secondsFor } from '@kakite/core/signing/to-sign'
import { db } from './db/index.ts'
import { people, shared, sharedFilms } from './db/schema.ts'
import { env } from './env.ts'
import { known, type Who } from './people.ts'
import { signBack } from './signed.ts'
import { hold } from './turn.ts'

type Row = typeof shared.$inferSelect
/** Nobody guesses 128 bits. */
const CODE_BYTES = 16
const AT_ONCE = 2

const asShared = ({ id, code, parts, of, madeAt }: Row): Shared => ({
  id,
  address: `${env.address}${SHARED_AT}/${code}`,
  words: parts.map(({ says }) => says).join(' '),
  hasOf: of !== null,
  madeAt: madeAt.toISOString(),
})
export const takenBack = () => ({ goneAt: new Date(), parts: [], of: null })
const theirs = (person: string) => and(eq(shared.owner, person), isNull(shared.goneAt))

/** Everything they have out there, newest first. */
export const sharedBy = async (person: string) =>
  (await db().select().from(shared).where(theirs(person)).orderBy(desc(shared.madeAt))).map(asShared)

export async function share(who: Pick<Who, 'id' | 'guest'>, asked: ToShare): Promise<Shared[]> {
  // It says who it's from, and only somebody who can come back can take it back.
  if (who.guest) throw new Fault('sign-in-first')
  if (asked.do === 'take back') {
    await db().transaction(async (tx) => {
      const [gone] = await tx
        .update(shared)
        .set(takenBack())
        .where(and(eq(shared.id, asked.id), theirs(who.id)))
        .returning({ id: shared.id })
      if (gone) await tx.delete(sharedFilms).where(eq(sharedFilms.shared, gone.id))
    })
    return sharedBy(who.id)
  }
  const parts = partsOf(asked.words)
  if (!parts.length) throw new Fault('nothing-to-sign')
  if (secondsFor(parts) > MOST_SHARED_SECONDS) throw new Fault('too-long-to-share')
  const { signer } = (await known(who.id)).ways,
    of = asked.of && asked.of !== asked.words ? asked.of : null
  const made = await db().transaction(async (tx) => {
    await hold(tx, who.id)
    const [there] = await tx.select().from(shared).where(eq(shared.id, asked.id))
    if (there) {
      if (there.owner !== who.id || there.goneAt || JSON.stringify(there.parts) !== JSON.stringify(parts))
        throw new Fault('not-yours')
      // The first answer got lost, so nobody has the link yet. What they press now is what's behind it: never the whole letter when this time they didn't want that.
      if (there.of !== of) await tx.update(shared).set({ of }).where(eq(shared.id, there.id))
      return undefined
    }
    const [has] = await tx.select({ of: count() }).from(shared).where(theirs(who.id))
    if ((has?.of ?? 0) >= MOST_SHARED) throw new Fault('too-many-shared')
    const [row] = await tx
      .insert(shared)
      .values({ id: asked.id, owner: who.id, code: randomBytes(CODE_BYTES).toString('base64url'), signer, parts, of })
      .returning()
    return row
  })
  if (made) void makeReady(made)
  return sharedBy(who.id)
}

/* ---------- its films ---------- */

/** Made the first time somebody needs one, and never twice at once. So it doesn't matter if this program was started again halfway. */
const making = new Map<string, Promise<Buffer>>()
/** A try can cost its owner time also when nothing comes of it, and anybody who has the link asks for it. So one sentence is only tried so often, and not at once again. There's one web program, so this is enough. */
const failed = new Map<string, { times: number; at: number }>()
const MOST_TRIES = 3,
  TRIED_AGAIN_AFTER_MS = 60_000,
  FORGOTTEN_AFTER_MS = 24 * 3_600_000
function mayTry(name: string) {
  const last = failed.get(name),
    ago = last && Date.now() - last.at
  if (!last || ago === undefined || ago > FORGOTTEN_AFTER_MS) {
    failed.delete(name)
    return true
  }
  return last.times < MOST_TRIES && ago > TRIED_AGAIN_AFTER_MS
}
function filmOf(row: Row, part: number) {
  const name = `${row.id} ${part}`,
    now = making.get(name)
  if (now) return now
  const mine = (async () => {
    const [there] = await db()
      .select({ film: sharedFilms.film })
      .from(sharedFilms)
      .where(and(eq(sharedFilms.shared, row.id), eq(sharedFilms.part, part)))
    if (there) return there.film
    if (!mayTry(name)) throw new Fault('sign-speak-down')
    const film = await signBack(
      { id: row.owner, guest: false },
      { signs: row.parts[part]!.signs, signer: row.signer },
    ).catch((error: unknown) => {
      failed.set(name, { times: (failed.get(name)?.times ?? 0) + 1, at: Date.now() })
      throw error
    })
    failed.delete(name)
    await db().transaction(async (tx) => {
      // Taken back meanwhile. Then nothing of it is kept.
      const [still] = await tx
        .select({ id: shared.id })
        .from(shared)
        .where(and(eq(shared.id, row.id), isNull(shared.goneAt)))
        .for('share')
      if (!still) throw new Fault('not-yours')
      await tx.insert(sharedFilms).values({ shared: row.id, part, film }).onConflictDoNothing()
    })
    return film
  })().finally(() => making.delete(name))
  making.set(name, mine)
  return mine
}

/** So it's there when they open it. What doesn't work now is made when somebody looks. */
async function makeReady(row: Row) {
  const left = row.parts.map((_, part) => part)
  const work = async (): Promise<void> => {
    const part = left.shift()
    if (part === undefined) return
    await filmOf(row, part)
    return work()
  }
  await Promise.allSettled(Array.from({ length: AT_ONCE }, work))
}

/* ---------- for whoever has the link ---------- */

const isCode = (code: string) => /^[\w-]{22}$/.test(code)
/** A chat gets the sender only, never the signed words or the original text. */
export async function sharedSender(code: string) {
  if (!isCode(code)) return
  const [row] = await db()
    .select({ name: people.name })
    .from(shared)
    .innerJoin(people, eq(people.id, shared.owner))
    .where(and(eq(shared.code, code), isNull(shared.goneAt)))
  return row && (linkName('letter', row.name) ?? '')
}

export async function linkAvailable(code: string) {
  if (!isCode(code)) return false
  const [row] = await db()
    .select({ id: shared.id })
    .from(shared)
    .where(and(eq(shared.code, code), isNull(shared.goneAt)))
  return Boolean(row)
}

async function rowOf(code: string) {
  if (!isCode(code)) return
  const [found] = await db()
    .select({ row: shared, from: people.name })
    .from(shared)
    .innerJoin(people, eq(people.id, shared.owner))
    .where(eq(shared.code, code))
  return found
}
/** `gone`: it was taken back. Nothing at all: there never was one, or everything was deleted. */
export async function behind(code: string): Promise<(Behind & { gone?: false }) | { gone: true } | undefined> {
  const found = await rowOf(code)
  if (!found) return
  if (found.row.goneAt) return { gone: true }
  const { row } = found,
    from = linkName('letter', found.from)
  return { ...(from && { from }), signer: row.signer, parts: row.parts, ...(row.of && { of: row.of }) }
}
export async function filmBehind(code: string, part: number) {
  const row = (await rowOf(code))?.row
  if (!row || row.goneAt || !row.parts[part]) throw new Fault('not-yours')
  return filmOf(row, part)
}

const SAYS_SO_FOR_MS = 90 * 24 * 3_600_000
/** Until then the page says that it was taken back. After it, there's no page. */
export const forgetShared = (now: Date) =>
  db()
    .delete(shared)
    .where(lt(shared.goneAt, new Date(now.getTime() - SAYS_SO_FOR_MS)))
