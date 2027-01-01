// One path for every sentence, signed, typed or pressed, wherever that was. The first one that takes it has it, and the last one always does.
import type { Here, Sentence, Taken, Taker } from './here.ts'
import { box } from './takers/box.ts'
import { card } from './takers/card.ts'
import { danger } from './takers/danger.ts'
import { finds } from './takers/finds.ts'
import { goingOn } from './takers/going-on.ts'
import { made } from './takers/made.ts'
import { memory } from './takers/memory.ts'
import { order } from './takers/order.ts'
import { question, restOfAnswer } from './takers/question.ts'
import { nothingRuns, running } from './takers/running.ts'
import { secret } from './takers/secret.ts'
import { talk } from './takers/talk.ts'
import { taught } from './takers/taught.ts'

/** The order is what decides. Why it's this one: each of them has a sentence in the tests that only comes out right like this. */
const STEPS = {
  talk,
  danger,
  secret,
  running,
  'going on': goingOn,
  question,
  card,
  box,
  made,
  taught,
  memory,
  order,
  'rest of an answer': restOfAnswer,
  finds,
  'nothing runs': nothingRuns,
} satisfies Record<string, Taker>
export type Way = Taken & { /** Who took it. */ by: keyof typeof STEPS | 'ai' }

export function path(sentence: Sentence, here: Here): Way {
  for (const [by, takes] of Object.entries(STEPS) as [keyof typeof STEPS, Taker][]) {
    const taken = takes(sentence, here)
    if (taken) return { ...taken, by }
  }
  return { is: 'ai', words: sentence.words, by: 'ai' }
}
