// What they said belongs to something they talked about before. It goes there, and this one stops.
import { Fault } from '@kakite/core/faults'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db/index.ts'
import { jobs } from '../../db/schema.ts'
import { FREE, saidMore, withoutWords, type Call } from '../../kept/jobs.ts'
import { text, tool } from '../tool.ts'
import type { Working } from '../working.ts'

export const goOnIn = tool({
  name: 'go_on_in',
  description:
    'They want to go on with something you two talked about before: "Go on about my rent". "id": that talk, from their_notes. What they said goes there, and you stop here.',
  takes: { id: text },
  looks: false,
  run: (job, call, args) => goesThere(job, call, String(args.id ?? '').trim()),
})
export const forTheOtherOne = tool({
  name: 'for_the_other_one',
  description: 'What they said is about what you did before. It goes there, and you stop here.',
  takes: {},
  looks: false,
  run: (job, call) => goesThere(job, call, job.row.from.about),
})

async function goesThere(job: Working, call: Call, about: string | undefined): Promise<boolean> {
  const { owner, id } = job.row,
    seen = about === job.row.from.about ? job.row.from.seen : undefined
  if (job.isTalk)
    return job.back(call, { did_not_work: 'They are in the middle of this one, so it stays here. Answer them here.' })
  if (!about || about === id || !z.uuid().safeParse(about).success)
    return job.back(call, { did_not_work: 'There is no other one with that id.' })
  const [other] = await db()
    .select()
    .from(jobs)
    .where(and(eq(jobs.id, about), eq(jobs.owner, owner), eq(jobs.gone, false)))
  if (!other) return job.back(call, { did_not_work: 'They deleted that one. So take this as something new.' })
  // It's said there and ends here in the same step, so their words are never lost between the two.
  const words = [job.row.asked, ...job.row.saidSince].join('\n')
  try {
    await job.save(
      (now) => ({
        gone: true,
        stands: 'done',
        asked: '',
        from: withoutWords(now),
        steps: [],
        heard: [],
        codes: {},
        saidSince: [],
        shows: { movedTo: about },
        ...FREE,
      }),
      {
        also: async ({ of, write }) => {
          const there = await of(about)
          if (there.gone) throw new Fault('job-over')
          await write(about, saidMore(there, words, { signed: job.row.from.signed, seen }))
        },
      },
    )
  } catch (error) {
    // Deleted this very moment, on another device.
    if (error instanceof Fault && error.code === 'job-over')
      return job.back(call, { did_not_work: 'They deleted that one. So take this as something new.' })
    throw error
  }
  return false
}
