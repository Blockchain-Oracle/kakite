// "What did I miss?": the last minutes, made short and signed at once. Or the last of it the way it was.
import { asFault } from '../faults.ts'
import { MOST_TO_WRITE } from '../asking/writing.ts'
import type { Line, Theirs, Yours } from './kinds.ts'
import { toSign, written } from './lines.ts'
import { TALK } from './numbers.ts'
import type { Signing } from './signing.ts'
import type { State } from './state.ts'
import { saidUpTo } from './steer.ts'

const isTheirs = (one: Line): one is Theirs => one.by === 'them'
/** It can be signed just as they said it. */
const isLittle = (theirs: readonly Theirs[]) =>
  theirs.length <= TALK.fewMissed.sentences &&
  theirs.reduce((sum, { words }) => sum + words.split(/\s+/).length, 0) <= TALK.fewMissed.words
/** Nobody has heard or read these. */
const isUnsaid = ({ is }: Yours) => is === 'held' || is === 'waits' || is === 'late' || is === 'press' || is === 'doubt'

export function newMissed(talk: State, { signsNow, onceMore }: Signing) {
  const { short, tell, isOver, staysHere } = talk
  /** Which time they asked. What comes for an earlier one is too late. */
  let asksFor = 0

  /** Theirs and yours, from the last minutes, as long as it fits. */
  function lately() {
    const from = Date.now() - TALK.missedMs,
      all = talk.now.lines.filter(
        (one) =>
          one.at >= from &&
          !one.isUnkept &&
          !(one.by === 'them'
            ? one.isDraft || staysHere(one)
            : one.loud || isUnsaid(one) || (one.isCut && !saidUpTo(one.theirs ?? one.words, one.upTo))),
      ),
      its: string[] = []
    let long = 0,
      since = 0
    for (const one of all.toReversed()) {
      const line = written(talk, one)
      long += line.length + 1
      if (long > MOST_TO_WRITE) break
      its.unshift(line)
      since = one.at
    }
    const theirs = all.filter(isTheirs)
    return { since: since || Date.now(), words: theirs.length ? its.join('\n') : '', theirs }
  }
  async function missed() {
    const { since, words, theirs } = lately(),
      mine = ++asksFor
    if (!words) return tell({ missed: { since, is: 'not' } })
    if (isLittle(theirs)) {
      tell({ missed: { since, is: 'again', these: theirs.map(({ id }) => id) } })
      return onceMore(theirs)
    }
    tell({ missed: { since, is: 'reading' } })
    try {
      const { words: its, lostNot } = await short(words)
      if (mine !== asksFor || isOver()) return
      tell({ missed: { since, is: 'here', words: its, ...(lostNot && { lostNot }) } })
      signsNow(its)
    } catch (error) {
      if (mine === asksFor && !isOver()) tell({ missed: { since, is: 'not', why: asFault(error) } })
    }
  }
  /** Whatever is still being made short isn't wanted any more. */
  const drops = () => {
    asksFor += 1
  }
  const knowsIt = () => {
    drops()
    tell({ missed: undefined })
  }

  return {
    missed,
    drops,
    knowsIt,
    /** The last of it the way it was, when nobody can make it short. */
    lastWords() {
      knowsIt()
      signsNow(
        talk.now.lines
          .filter((one): one is Theirs => one.by === 'them' && !one.isDraft)
          .slice(-TALK.lastWords)
          .map(toSign)
          .join(' '),
      )
    },
  }
}
