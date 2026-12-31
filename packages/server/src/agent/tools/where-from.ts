// They want to know where something it said is from.
import { endsWith } from '../the-answer.ts'
import { text, tool } from '../tool.ts'

export const whereItsFrom = tool({
  name: 'where_from',
  description:
    'They want to know how you know something you said, or where it is from. The pages and apps you looked in then lie open under your answer. This is your whole answer, so nothing comes after it. "says": one short sentence with where it is from: "It is in your calendar. Maya put it there on Monday." When you never looked it up, say that.',
  takes: { says: text },
  looks: false,
  ends: 'answers',
  run: async (job, call, args) => {
    const says = String(args.says ?? '').trim()
    return says
      ? endsWith(job, call, () => ({ says: job.texts.fill(says), opensFrom: true }))
      : job.back(call, { did_not_work: 'Say where it is from.' })
  },
})
