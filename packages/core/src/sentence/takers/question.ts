// The answer to a question that's open, when it surely is one.
import { whichOffered } from '../../asking/answers.ts'
import { saysYes } from '../../kept/job.ts'
import { bareName } from '../../kept/thing.ts'
import type { Taker } from '../here.ts'

const A_NO = new Set(['no', 'no thanks', 'no thank you', 'dont', 'do not', 'not now'])

export const question: Taker = ({ words }, { question: its }) => {
  if (!its) return undefined
  const { id, wants, choices = [] } = its,
    answered = (with_: string | number | boolean) => ({ is: 'answered' as const, id, with: with_ })
  if (wants === 'words') return answered(words)
  if (wants === 'yes') return saysYes(words) ? answered(true) : A_NO.has(bareName(words)) ? answered(false) : undefined
  const at = whichOffered(
    words,
    choices.map((says) => ({ says })),
  )
  return at === undefined ? undefined : answered(at)
}
/** Anything else they say while somebody who can think has asked, unless it was an order. */
export const restOfAnswer: Taker = ({ words }, { question: its }) =>
  its?.isFromAi ? { is: 'answered', id: its.id, with: words } : undefined
