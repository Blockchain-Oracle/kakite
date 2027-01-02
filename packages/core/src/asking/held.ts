// What "this" is, where it stands on their screen: the words they selected, and what Kakite is doing with them.
import { isQuestion } from '../kept/job.ts'

/** `held`: marked. `reads`: the pen runs along under them. `changes`: it runs through them. `new`: other words took their place. `asks`: one word of the new ones may be wrong. `leaves`: they're about to go to somebody, and the mark gets shorter until they do. `yours`: boxes only they can fill in, each with a ring and its number. `signs`: somebody signs them, so all of them are pale, and the sentence they're at is strong. */
export type HeldHow = 'held' | 'reads' | 'changes' | 'new' | 'asks' | 'leaves' | 'yours' | 'signs'
/** Since when it gets shorter, on this computer's clock. `isStill`: their hands are up, so it waits. */
export type Leaving = { since: number; isStill: boolean }

/** Before anybody knows the answer: what they asked for says what the pen does. Only their own words can be changed, and a question changes nothing. */
export const penFor = (asked: string, canChange: boolean): 'reads' | 'changes' =>
  canChange && !isQuestion(asked) ? 'changes' : 'reads'

/** Kakite says that it's still at it after this long. */
export const LATE_MS = 5200
export const stillAtIt = (how: 'reads' | 'changes') => (how === 'reads' ? 'Still reading.' : 'Still writing.')
