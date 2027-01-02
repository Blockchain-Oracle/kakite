// What you sign or type, before the voice gets it: "again?" becomes a whole sentence, and "my turn" is said louder each time. Nothing is said that you didn't say.
import type { Yours } from './kinds.ts'
import { TALK } from './numbers.ts'
import type { Saying } from './saying.ts'
import type { State } from './state.ts'
import { isMyTurn, meantBy, SAY, steerOf } from './steer.ts'
import type { TheirWords } from './their-words.ts'

export function newYourWords(talk: State, saying: Saying, { isAnswer }: Pick<TheirWords, 'isAnswer'>) {
  const { tell, change, isOver } = talk,
    { say } = saying
  let wanted = { at: -Infinity, times: 0 },
    offers: ReturnType<typeof setTimeout> | undefined,
    rests: ReturnType<typeof setTimeout> | undefined

  function tellThem(words: string, holdsMs: number = TALK.holdsMs.typed) {
    const its = words.trim(),
      last = talk.now.lines.at(-1)
    if (!its || isOver()) return
    if (isMyTurn(its)) return myTurn()
    // They said nothing in between, and it was really said.
    const isRightAfter =
        last?.by === 'you' && last.is !== 'doubt' && last.is !== 'late' && Date.now() - last.at < TALK.meantWithinMs,
      meant = isRightAfter ? meantBy(last.words, its) : undefined
    // "Again?" is said at once: it can't say anything wrong.
    const steers = isAnswer() ? steerOf(its) : undefined
    say(steers ?? (meant?.isSure ? meant.words : undefined) ?? its, {}, steers ? 0 : holdsMs)
    clearTimeout(offers)
    tell({ instead: meant && !meant.isSure ? meant.words : undefined })
    if (talk.now.instead) offers = setTimeout(() => tell({ instead: undefined }), TALK.insteadMs)
  }

  /** The room hears it, and whoever sees the screen sees it. */
  function myTurn() {
    if (isOver()) return
    const at = performance.now(),
      times = at - wanted.at < TALK.louderWithinMs ? wanted.times + 1 : 1,
      words = times > 1 ? SAY.myTurnAgain : SAY.myTurn
    wanted = { at, times }
    // One that's still waiting to be said isn't said twice, only louder.
    const waits = talk.now.lines.find((one) => one.by === 'you' && one.loud && one.is === 'waits')
    if (waits) change<Yours>(waits.id, { words, loud: times })
    else say(words, { loud: times })
    clearTimeout(rests)
    tell({ wants: { words, times } })
    rests = setTimeout(() => tell({ wants: undefined }), TALK.wantsMs)
  }

  return {
    tellThem,
    myTurn,
    /** One of your phrases, exactly as it is. */
    phrase(words: string) {
      if (!isOver()) say(words)
    },
    /** The last thing they said was meant in the place of the one before. */
    meantThat() {
      const { instead } = talk.now
      tell({ instead: undefined })
      if (instead) say(instead)
    },
    close() {
      for (const one of [offers, rests]) clearTimeout(one)
    },
  }
}
