// Starts a timer, changes one, or takes it away.
import { MOST_NAME, nextOf } from '@kakite/core/things'
import { LONGEST_TIMER_MS, newTimer } from '@kakite/core/timers'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db/index.ts'
import { things } from '../../db/schema.ts'
import { asChange, thingsOf } from '../../things.ts'
import { text, tool } from '../tool.ts'

export const timer = tool({
  name: 'timer',
  description:
    'Start a timer, or change one. "id" is empty for a new one. "seconds" is from now. "stop": take it away.',
  takes: { id: text, seconds: { type: 'integer' }, name: text, stop: { type: 'boolean' } },
  looks: false,
  run: async (job, call, args) => {
    const { owner } = job.row
    const { seconds, name, stop } = z
        .object({ seconds: z.number().catch(0), name: z.string().catch(''), stop: z.boolean().catch(false) })
        .parse(args),
      ms = Math.round(seconds * 1_000)
    const [had] = args.id
      ? await db()
          .select()
          .from(things)
          .where(and(eq(things.owner, owner), eq(things.kind, 'timer'), eq(things.id, String(args.id))))
          .catch(() => [])
      : []
    if (stop && !had) return job.back(call, { did_not_work: 'There is no such timer.' })
    if (!stop && (ms <= 0 || ms > LONGEST_TIMER_MS))
      return job.back(call, { did_not_work: 'A timer is between a second and a day.' })
    const fresh = newTimer(Math.max(ms, 1), name.trim().slice(0, MOST_NAME))
    const change = had
      ? nextOf(asChange(had), stop ? { gone: true, words: '' } : { words: fresh.words || had.words, body: fresh.body })
      : fresh
    await thingsOf(owner).save([change])
    return job.back(call, { done: true, id: change.id })
  },
})
