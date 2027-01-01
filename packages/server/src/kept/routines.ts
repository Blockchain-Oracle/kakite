// What they want again and again, as it lies in the database. When one begins is in agent/again.ts.
import { onAgain, routineOf, type Routine } from '@kakite/core/kept/routine'
import { MOST_MARKS } from '@kakite/core/kept/thing'
import { and, eq } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { things } from '../db/schema.ts'
import type { Turn } from './jobs.ts'

export type RoutineRow = typeof things.$inferSelect

export async function routineIn({ me, tx }: Turn, id: string): Promise<RoutineRow | undefined> {
  const [row] = await tx
    .select()
    .from(things)
    .where(and(eq(things.id, id), eq(things.owner, me.id), eq(things.kind, 'routine'), eq(things.gone, false)))
  return row
}
export const keepRoutine = ({ tx, next }: Turn, { id, marks }: RoutineRow, body: Routine) =>
  tx
    .update(things)
    .set({ body, n: next(), changedAt: new Date(), marks: [...marks, newId()].slice(-MOST_MARKS) })
    .where(eq(things.id, id))

/** They've signed in again, so what was paused for that goes on. */
export async function goOnAgain(turn: Turn, ids: string[]) {
  for (const id of new Set(ids)) {
    const row = await routineIn(turn, id)
    if (row && routineOf(row).paused) await keepRoutine(turn, row, onAgain(routineOf(row)))
  }
}
