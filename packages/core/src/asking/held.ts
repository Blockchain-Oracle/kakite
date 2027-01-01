// What "this" is, where it stands on their screen: the words they selected, and what Kakite is doing with them.
import { isQuestion } from '../kept/job.ts'

/** `held`: marked. `reads`: the pen runs along under them. `changes`: it runs through them. `new`: other words took their place. `asks`: one word of the new ones may be wrong. */
export type HeldHow = 'held' | 'reads' | 'changes' | 'new' | 'asks'

/** Before anybody knows the answer: what they asked for says what the pen does. Only their own words can be changed, and a question changes nothing. */
export const penFor = (asked: string, canChange: boolean): 'reads' | 'changes' =>
  canChange && !isQuestion(asked) ? 'changes' : 'reads'

/** Kakite says that it's still at it after this long. */
export const LATE_MS = 5200
export const stillAtIt = (how: 'reads' | 'changes') => (how === 'reads' ? 'Still reading.' : 'Still writing.')
