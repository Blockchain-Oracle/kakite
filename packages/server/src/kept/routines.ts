// What they want again and again, as it lies in the database. When one begins is in agent/again.ts.
import { onAgain, routineOf, type Routine } from '@kakite/core/kept/routine'
import { keepBody, thingIn, type ThingRow } from './from-here.ts'
import type { Turn } from './jobs.ts'

export const routineIn = (turn: Turn, id: string) => thingIn(turn, 'routine', id)
export const keepRoutine = (turn: Turn, row: ThingRow, body: Routine) => keepBody(turn, row, { body })

/** They've signed in again, so what was paused for that goes on. */
export async function goOnAgain(turn: Turn, ids: string[]) {
  for (const id of new Set(ids)) {
    const row = await routineIn(turn, id)
    if (row && routineOf(row).paused) await keepRoutine(turn, row, onAgain(routineOf(row)))
  }
}
