// Says what's in front of someone and what's wanted of them, before they've signed. What it reads is never logged.
import 'server-only'
import { zodTextFormat } from 'openai/helpers/zod'
import * as z from 'zod'
import { LOOK_MAX_TOKENS, LOOK_TIMEOUT_MS, MIND_EFFORT, MOST_REPLIES } from '@app/core/constants/mind'
import { WRITING_MODEL } from '@app/core/constants/writing'
import { type Look, type LookRequest, REPLY_KINDS } from '@app/core/front/contract'
import { checkWritten } from '@app/core/mind/facts'
import { SigningError } from '@app/core/signing/contract'
import { asText, OUTSIDE } from './front'
import { asOurs, openai } from './openai'
import { clockAndDays } from './planner'

const RULES = `You are the interpreter of a Deaf person who would rather sign than read long English. You look at what's on their screen and tell them, in a breath, what it is and what it wants from them.

${OUTSIDE}

"says": one short sentence with who and what, in plain everyday words: "Sam wants to move Thursday to Friday at 3." At most fifteen words. For a conversation, only the newest thing said to them. For a page or a letter, what it's for. Names, days, times and amounts exactly as they stand there. Never leave out a "not". Always in English, whatever language it's in.
"wants": one short sentence on what they have to do or answer, and by when if it says: "Sam needs a yes or no." "Pay €40 before Friday." Null if nobody is waiting for anything, or if the person already answered.
"replies": answers this person could give, in their own voice, short and natural, ready to send. Only if someone asked them something that a short answer settles. Each has to mean something different: one that says yes, one that says no, and one that puts it off or asks back, in that order, each at most twelve words. Take days and times only from the screen. Never give a reason, make a promise or say how they feel. If it isn't a question to them, or the honest answer needs something only they know, return an empty list. A form is never answered this way: say what it's for, under "wants" what it asks of them, and return an empty list.

"kind" of a reply: "yes", "no", "later" or "other".`

const answer = z.object({
  says: z.string(),
  wants: z.string().nullable(),
  replies: z.array(z.object({ text: z.string(), kind: z.enum(REPLY_KINDS) })),
})
const format = zodTextFormat(answer, 'look')

export async function lookAt({ front, now }: LookRequest): Promise<Look> {
  const response = await openai()
    .responses.parse(
      {
        model: WRITING_MODEL,
        store: false,
        max_output_tokens: LOOK_MAX_TOKENS,
        reasoning: { effort: MIND_EFFORT },
        input: [
          { role: 'developer', content: RULES },
          { role: 'developer', content: clockAndDays(now) },
          { role: 'user', content: asText(front) },
        ],
        text: { format },
      },
      { timeout: LOOK_TIMEOUT_MS },
    )
    .catch((cause: unknown) => {
      throw asOurs('looking')(cause)
    })
  const seen = response.output_parsed
  if (response.status !== 'completed' || !seen?.says.trim()) throw new SigningError('unknown')
  const { text, selected = '', draft = '', title = '' } = front
  const all = [title, text, selected, draft].join('\n')
  // An offered answer may only name a day, a number or a person that's there to be seen.
  const isThere = (reply: string) => {
    const { added, check } = checkWritten(reply, { signed: '', front: all })
    return added.every((fact) => fact === 'not') && check.length === 0
  }
  return { ...seen, wants: seen.wants?.trim() || null, replies: seen.replies.filter((reply) => reply.text.trim() && isThere(reply.text)).slice(0, MOST_REPLIES) }
}
