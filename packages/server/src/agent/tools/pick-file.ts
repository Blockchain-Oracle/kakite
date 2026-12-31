// They picked one of the files that were made for them to pick from.
import { filesOf } from '../../files.ts'
import { text, tool } from '../tool.ts'

export const pickFile = tool({
  name: 'pick_file',
  description: 'They picked one of the files you made for them to pick from. "id": that one.',
  takes: { id: text },
  looks: false,
  run: async (job, call, args) =>
    job.back(
      call,
      await filesOf(job.row.owner)
        .do({ do: 'pick', id: String(args.id ?? '').trim() })
        .then(
          () => ({ done: true }),
          () => ({ did_not_work: 'That file isn’t there. Find its id with their_notes.' }),
        ),
    ),
})
