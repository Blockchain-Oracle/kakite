// Every change to a card first holds the person's own row, like every change to their notes. So the yes, "Take it back" and the sending come one after the other, and only one of them can have it.
import { type Row, HERE } from './row.ts'
import { Fault } from '@kakite/core/faults'
import { givesSecret } from '@kakite/core/memory/never'
import { and, eq, ne, sql } from 'drizzle-orm'
import { db, type Tx } from '../db/index.ts'
import { cards, jobs, people } from '../db/schema.ts'
import { learnFrom } from '../memory.ts'
import { hold, tellDevices } from '../turn.ts'

type Turn = {
  find: (id: string) => Promise<Row | undefined>
  of: (id: string) => Promise<Row>
  write: (id: string, to: Partial<Row>) => Promise<Row>
  add: (row: typeof cards.$inferInsert) => Promise<Row>
  /** Everything else that was made for the same order. */ beside: (row: Row) => Promise<Row[]>
  next: () => number
}

const one = ([row]: Row[]) => {
  if (!row) throw new Fault('not-yours')
  return row
}

/** A password in a letter is theirs to send, and nobody keeps it (rule 28). So what they asked for goes an hour after it's over, and the letter with it. */
async function keepsNot(tx: Tx, { group, owner, words }: Row) {
  if (group && givesSecret(words))
    await tx
      .update(jobs)
      .set({ from: sql`${jobs.from} || '{"unkept": true}'::jsonb` })
      .where(and(eq(jobs.id, group), eq(jobs.owner, owner)))
}
/** Who that was is remembered in the same step. Whatever goes wrong there, that it went is still true, and is still saved. */
async function learns(tx: Tx, person: string, row: Row, next: () => number) {
  await tx
    .transaction((inside) => learnFrom(inside, person, row, next))
    .catch((error) => console.error('couldn’t remember who that was', error?.code))
}
/** Holds this person's row until all of it is saved, or none of it. */
export async function inTurn<T>(whose: string, work: (turn: Turn) => Promise<T>): Promise<T> {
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
      beside: async ({ id, group }) =>
        group
          ? tx
              .select()
              .from(cards)
              .where(and(eq(cards.group, group), eq(cards.owner, person), ne(cards.id, id)))
          : [],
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
        if (to.words !== undefined) await keepsNot(tx, row)
        if (to.stands === 'sent') await learns(tx, person, row, () => (n += 1))
        return row
      },
      add: async (row) => {
        const its = one(
          await tx
            .insert(cards)
            .values({ ...row, owner: person })
            .returning(),
        )
        await keepsNot(tx, its)
        return its
      },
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

/** Whoever's it is by now: a guest may have signed in while it was on its way. Nothing happens when they deleted everything. `not` is who had it a moment ago, and doesn't any more. */
export async function itsTurn<T>(id: string, work: (turn: Turn) => Promise<T>, not?: string): Promise<T | undefined> {
  const [its] = await db().select({ owner: cards.owner }).from(cards).where(eq(cards.id, id))
  if (!its || its.owner === not) return undefined
  return inTurn(its.owner, work).catch((error) => {
    if (error instanceof Fault && (error.code === 'who-is-this' || error.code === 'not-yours'))
      return itsTurn(id, work, its.owner)
    throw error
  })
}
