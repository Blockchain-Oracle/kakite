// What they just asked and were told, so the next thing they sign can go on from it: "And on Monday?" "Tell Sam that."
// Only here, only for a few minutes, and gone with the page.
import type { ActorRefFrom } from 'xstate'
import { EARLIER_FOR_MS, MOST_EARLIER } from '../constants/mind.ts'
import type { Line } from '../memory/contract.ts'
import type { sentenceMachine } from '../signing/sentence.ts'
import type { MindRequest } from './contract.ts'

export type Exchange = NonNullable<MindRequest['earlier']>[number]
type Told = Exchange & { id: string; at: number }

let told: readonly Told[] = []

export const earlierNow = (now = Date.now()): Exchange[] | undefined => {
  told = told.filter(({ at }) => now - at < EARLIER_FOR_MS)
  return told.length === 0 ? undefined : told.map(({ asked, answer }) => ({ asked, answer }))
}

/** An answer grows while it comes in, so the same one takes its own place. */
export const hearAnswer = (one: Omit<Told, 'at'>, at = Date.now()) => {
  told = [...told.filter(({ id }) => id !== one.id), { ...one, at }].slice(-MOST_EARLIER)
}
export const forgetEarlier = () => void (told = [])

/** Whatever this sentence ends up being told is what the next one may go on from. */
export const followAnswer = (actor: ActorRefFrom<typeof sentenceMachine>) =>
  actor.subscribe(({ context: { read, plan, answer, isUnknown } }) => {
    if (plan?.kind === 'find' && answer?.sources && answer.text.trim() && !isUnknown) hearAnswer({ id: read.id, asked: plan.question, answer: answer.text })
  })

const EARLIER = 'earlier-'
/** The answer they had, as a line of its own, so what's taken from it can say where it's from. */
export const asLines = (earlier: readonly Exchange[] = []): Line[] => earlier.map(({ answer }, i) => ({ id: `${EARLIER}${i}`, kind: 'moment', text: answer, who: [], said: 'you', at: 0, from: '' }))
export const isEarlier = ({ id }: Pick<Line, 'id'>) => id.startsWith(EARLIER)
