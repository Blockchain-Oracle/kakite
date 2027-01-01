// “Done”: they've answered some other way, or don't want to. Only which message it was is kept, and nothing of what was written. Does that person write again, they wait again.
import type { Mine } from '../kept/kept.ts'
import { isKind } from '../kept/kept.ts'
import { newThing } from '../kept/thing.ts'
import type { Thread } from './thread.ts'
import { lastOf } from './who-wrote.ts'

/** Nobody looks further back than that, so an older one says nothing any more. */
const COUNTS_FOR_MS = 60 * 86_400_000

const isOf =
  ({ at, id }: Thread) =>
  ({ body }: { body: { at: string; thread: string } }) =>
    body.at === at && body.thread === id

export const isDone = (thread: Thread, kept: readonly Mine[]) =>
  kept
    .filter(isKind('done'))
    .filter(isOf(thread))
    .some(({ body }) => body.last === lastOf(thread).id)
export const doneWith = (thread: Thread) =>
  newThing('done', '', { at: thread.at, thread: thread.id, last: lastOf(thread).id })
/** What a new one takes the place of, and what's too old to matter. */
export const overWith = (thread: Thread, kept: readonly Mine[], now: number) =>
  kept.filter(isKind('done')).filter((one) => isOf(thread)(one) || now - Date.parse(one.madeAt) > COUNTS_FOR_MS)
