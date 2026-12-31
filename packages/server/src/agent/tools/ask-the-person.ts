// Asks them one short question, and waits for the answer.
import { z } from 'zod'
import { FREE } from '../../jobs.ts'
import { makesUp } from '../around.ts'
import { theyAnswered } from '../ask-them.ts'
import { strings, text, tool } from '../tool.ts'

export const askThePerson = tool({
  name: 'ask_the_person',
  description:
    'Ask one short question, and wait for the answer. Two to four answers they can press, or none if it has to be their own words.',
  takes: { question: text, answers: strings },
  looks: false,
  ends: 'asks',
  run: async (job, call, args) => {
    if (await theyAnswered(job, call)) return true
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
        },
      },
      ...FREE,
    }))
    return false
  },
})
