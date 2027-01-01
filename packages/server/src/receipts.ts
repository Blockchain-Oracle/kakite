import type { ForgetReceipt } from '@kakite/core/cards/card'
import { Fault } from '@kakite/core/faults'
import { represented, type Job } from '@kakite/core/kept/job'
import { and, eq } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { asCard } from './cards/row.ts'
import { cards, jobs } from './db/schema.ts'
import { asJob, erasedJob, inTurn } from './kept/jobs.ts'

// A sent letter is history. Discarding a waiting approval would make it
// possible to restore and send it again. Never contact the provider here.
export function forgetReceipt(person: string, seen: ForgetReceipt) {
  return inTurn(person, async ({ tx, next, write }) => {
    const own = and(eq(cards.owner, person), eq(cards.id, seen.id))
    const [row] = await tx.select().from(cards).where(own).for('update')
    if (!row) throw new Fault('not-yours')
    const changed: Job[] = []
    if (row.place.forgotten === true) return { cards: [asCard(row)], jobs: changed }
    if (row.n !== seen.n || row.print !== seen.print || row.stands !== 'sent' || row.does !== 'Send')
      throw new Fault('card-changed')

    // Only retire the request when the letter accounts for all of it.
    // A step can still say waits until the next read projects its receipt.
    if (row.group) {
      const [parent] = await tx
        .select()
        .from(jobs)
        .where(and(eq(jobs.owner, person), eq(jobs.id, row.group)))
      if (parent && !parent.gone && !parent.heldBy && !parent.undoing.length && parent.steps.length === 1) {
        const job = asJob(parent),
          step = job.steps[0]!
        if (step.card === row.id && !job.again && !job.others) {
          if (step.stands === 'waits') job.steps = [{ ...step, stands: 'done' }]
          if (represented(job, new Set(), new Map([[row.id, job.id]])))
            changed.push(asJob(await write(job.id, erasedJob(parent))))
        }
      }
    }
    const [marker] = await tx
      .update(cards)
      .set({
        n: next(),
        place: { forgotten: true },
        way: 'forgotten',
        to: [],
        words: '',
        answers: [],
        more: [],
        about: null,
        account: null,
        app: null,
        draft: null,
        why: null,
        link: null,
        print: newId(),
      })
      .where(own)
      .returning()
    return { cards: [asCard(marker!)], jobs: changed }
  })
}
