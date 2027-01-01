// Remembers which of their apps, or of two accounts, something belongs in.
import { MOST_USE } from '@kakite/core/apps/app'
import { bareName } from '@kakite/core/kept/thing'
import { useItFor } from '../../apps/connected.ts'
import { hasReadOthers } from '../around.ts'
import { mayI } from '../ask-them.ts'
import { answeredIn } from '../heard.ts'
import { text, tool } from '../tool.ts'

export const rememberWhich = tool({
  name: 'remember_which',
  description:
    'They told you which of their apps, or which of two accounts, something belongs in. Remember it, so nobody asks again. "app": that one from their list, exactly as it stands there in quotes. "what": what it is for, in a few words: "the shopping list".',
  takes: { app: text, what: text },
  looks: false,
  run: async (job, call, args) => {
    const what = String(args.what ?? '')
        .trim()
        .slice(0, MOST_USE),
      one = job.apps.find(({ label, app, name }) => [label, app, name].includes(String(args.app)))
    if (!one || !what)
      return job.back(call, { did_not_work: 'Say which one, as it stands in their list, and what for.' })
    // It lasts, so after reading what others wrote it has to be their own word: what they said, or what they answered when they were asked.
    const isTheirs = [one.label, one.name].some((called) =>
      ` ${bareName([job.saidAll, ...answeredIn(job.heard)].join('\n'))} `.includes(` ${bareName(called)} `),
    )
    if (hasReadOthers(job) && !isTheirs) {
      const theySay = await mayI(job, call, `Shall I always use ${one.label} for “${what}”?`, 'Always')
      if (theySay !== 'yes') return theySay === 'no'
    }
    await useItFor(job.row.owner, one.id, what)
    return job.back(call, { done: true })
  },
})
