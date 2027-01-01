// Keeps a text for them in Kakite.
import { newNote } from '@kakite/core/kept/thing'
import { thingsOf } from '../../things.ts'
import { isStrange } from '../around.ts'
import { text, tool } from '../tool.ts'

export const keepNote = tool({
  name: 'keep_note',
  description: 'Keep a text for them in Kakite, such as a list or a plan they asked for. Not for your answer.',
  takes: { words: text },
  looks: false,
  run: async (job, call, args) => {
    const words = String(args.words ?? '').trim()
    if (!words) return job.back(call, { did_not_work: 'It was empty.' })
    // What's kept is read again later, and then it looks like theirs.
    if (isStrange(job, words))
      return job.back(call, { did_not_work: 'There is an address in it that nobody gave you. Leave that out.' })
    const note = newNote(job.texts.fill(words))
    await thingsOf(job.row.owner).save([note])
    return job.back(call, { kept: true })
  },
})
