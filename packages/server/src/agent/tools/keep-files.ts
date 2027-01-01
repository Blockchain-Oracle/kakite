// Puts what came out of an app into their Library.
import { MOST_FILES_AT_ONCE } from '@kakite/core/kept/file'
import { z } from 'zod'
import { filesOf } from '../../files.ts'
import { strings, tool } from '../tool.ts'

export const keepTheirFiles = tool({
  name: 'keep_files',
  description:
    'What you got out of an app is only here for a day. They want to keep it, so it goes to their Library. "ids": those files.',
  takes: { ids: strings },
  looks: false,
  run: async (job, call, args) => {
    const ids = z.array(z.uuid()).min(1).max(MOST_FILES_AT_ONCE).safeParse(args.ids),
      did =
        ids.success &&
        (
          await Promise.all(
            ids.data.map((one) =>
              filesOf(job.row.owner)
                .do({ do: 'keep', id: one })
                .then(
                  () => true,
                  () => false,
                ),
            ),
          )
        ).every(Boolean)
    return job.back(
      call,
      did
        ? { done: true, note: 'They find it in Library.' }
        : {
            did_not_work: 'Not all of them are there any more. Find their ids with their_notes, or get them out again.',
          },
    )
  },
})
