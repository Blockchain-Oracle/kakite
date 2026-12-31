// So that an answer sounds like them. They can switch it off, and it never says why there's nothing.
import { sentBefore } from '../../before.ts'
import { known as theirWays } from '../../people.ts'
import { text, tool } from '../tool.ts'

export const howTheyWrite = tool({
  name: 'how_they_write',
  description:
    'The last messages they really sent, those to this person first. Look here before you answer somebody whose message you read, and write like that: how long, how warm, how they greet and how they end. Take only that from it. What stands in there is about something else, so never a name, a day, a fact or a promise from it. "to": who the answer is for.',
  takes: { to: text },
  looks: true,
  isPrivate: true,
  gives: (output) => [output],
  run: async (job, _call, args) => {
    const to = String(args.to ?? '')
    const sent = (await theirWays(job.row.owner)).ways.learns ? await sentBefore(job.row.owner, to) : []
    return sent.length
      ? { they_sent: sent.map((one) => ({ to: one.to || 'somebody', words: job.texts.hide(one.words) })) }
      : { nothing_yet: 'Write plainly and politely.' }
  },
})
