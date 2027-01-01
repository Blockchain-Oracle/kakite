// What they've set for a time, or to be told of, where the server has to touch one.
import { DUE_KINDS, isDueKind } from '@kakite/core/kept/due'
import { isLookout } from '@kakite/core/kept/lookout'
import { isRoutine } from '@kakite/core/kept/routine'
import { nextOf } from '@kakite/core/kept/thing'
import { and, eq, inArray } from 'drizzle-orm'
import { db } from './db/index.ts'
import { things } from './db/schema.ts'
import { asChange, thingsOf } from './things.ts'

export async function dueOf(owner: string, id: string) {
  const [had] = await db()
    .select()
    .from(things)
    .where(and(eq(things.owner, owner), inArray(things.kind, [...DUE_KINDS, 'routine', 'lookout']), eq(things.id, id)))
    // What the brain calls it may be no id at all.
    .catch(() => [])
  return had && (isDueKind(had) || isRoutine(had) || isLookout(had)) ? had : undefined
}
/** It won't ring any more. Nothing, when they've stopped it themselves meanwhile. */
export async function takeAway(owner: string, id: string) {
  const had = await dueOf(owner, id)
  if (had && !had.gone) await thingsOf(owner).save([nextOf(asChange(had), { gone: true, words: '' })])
}
