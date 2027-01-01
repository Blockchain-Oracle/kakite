// Asks them one short question, and waits for the answer.
import { z } from 'zod'
import { FREE } from '../../kept/jobs.ts'
import { makesUp } from '../around.ts'
import { theyAnswered } from '../ask-them.ts'
import { strings, text, tool } from '../tool.ts'

export const askThePerson = tool({
  name: 'ask_the_person',
  description:
    "Ask one short question, and wait for the answer. Two to four answers they can press, or none if it has to be their own words. If it's about who a message is for, or where to write to them: `to` is who it's for, as they call them, and `words` exactly what it will say. Otherwise both are empty.",
  takes: { question: text, answers: strings, to: text, words: text },
  looks: false,
  ends: 'asks',
  run: async (job, call, args) => {
    if (await theyAnswered(job, call)) return true
    const [to, words] = [args.to, args.words].map((one) => String(one ?? '').trim())
    await job.save(() => ({
      stands: 'asking',
      shows: {
        question: {
          says: String(args.question),
          choices: z
            .array(z.string())
            .catch([])
            .parse(args.answers)
            .filter((one) => !makesUp(job, one))
            .slice(0, 4),
          ...(to && words && { for: { to, words: job.texts.fill(words) } }),
        },
      },
      ...FREE,
    }))
    return false
  },
})
