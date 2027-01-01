// One of their things, changed by our server and not by a device: when it came again, or that somebody wrote.
import { MOST_MARKS, type Kind } from '@kakite/core/kept/thing'
import { and, eq } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { things } from '../db/schema.ts'
import type { Turn } from './jobs.ts'

export type ThingRow = typeof things.$inferSelect

export async function thingIn({ me, tx }: Turn, kind: Kind, id: string): Promise<ThingRow | undefined> {
  const [row] = await tx
    .select()
    .from(things)
    .where(and(eq(things.id, id), eq(things.owner, me.id), eq(things.kind, kind), eq(things.gone, false)))
  return row
}
export const keepBody = ({ tx, next }: Turn, { id, marks }: ThingRow, to: Partial<Pick<ThingRow, 'body' | 'gone'>>) =>
  tx
    .update(things)
    .set({ ...to, n: next(), changedAt: new Date(), marks: [...marks, newId()].slice(-MOST_MARKS) })
    .where(eq(things.id, id))
