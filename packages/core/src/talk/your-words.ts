// What you sign or type, before the voice gets it: a hello comes first, "again?" becomes a whole sentence, and "my turn" is said louder each time.
import type { Yours } from './kinds.ts'
import { TALK } from './numbers.ts'
import type { Saying } from './saying.ts'
import type { State } from './state.ts'
import { isMyTurn, meantBy, SAY, saysItKeeps, steerOf, wantsToSay } from './steer.ts'
import type { TheirWords } from './their-words.ts'

export function newYourWords(talk: State, saying: Saying, { isAnswer }: Pick<TheirWords, 'isAnswer'>) {
  const { ways, call, link, tell, change, isOver } = talk,
    { say } = saying
  let wanted = { at: -Infinity, times: 0 },
    offers: ReturnType<typeof setTimeout> | undefined,
    rests: ReturnType<typeof setTimeout> | undefined

  /** It's been said to them, or it's about to be. */
  const knowsKept = () => talk.now.lines.some((one) => one.by === 'you' && one.tellsKept)
  const sayKept = () => say(SAY.kept, { tellsKept: true })
  /** In a call nobody sees you, and they hear a new voice. In a room you say hello yourself, with a button, or not at all. */
  function greets() {
    if (!ways().hello) return
    const tellsKept = Boolean(ways().keeps) && !talk.now.isForgetting
    if (!saying.hasTalked && call) return say(tellsKept ? SAY.helloKept : SAY.hello, { isHello: true, tellsKept })
    // They began, so there was no hello. That it's kept, they still have to know.
    if (tellsKept && !link && !knowsKept()) sayKept()
  }

  function tellThem(words: string, holdsMs: number = TALK.holdsMs.typed) {
    const its = words.trim(),
      last = talk.now.lines.at(-1)
    if (!its || isOver()) return
    if (isMyTurn(its)) return myTurn()
    greets()
    // They said nothing in between, and it was really said.
    const isRightAfter =
        last?.by === 'you' &&
        !last.isHello &&
        last.is !== 'doubt' &&
        last.is !== 'late' &&
        Date.now() - last.at < TALK.meantWithinMs,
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
      its = wantsToSay(ways().name),
      words = times > 1 ? `Excuse me! ${its.replace(/^Excuse me, i/i, 'I')}` : its
    wanted = { at, times }
    // One that's still waiting to be said isn't said twice, only louder.
    const waits = talk.now.lines.find((one) => one.by === 'you' && one.loud && one.is === 'waits')
    if (waits) change<Yours>(waits.id, { words, loud: times })
    else say(words, { loud: times })
    clearTimeout(rests)
    tell({ wants: { words: its, times } })
    rests = setTimeout(() => tell({ wants: undefined }), TALK.wantsMs)
  }

  return {
    tellThem,
    myTurn,
    /** The first thing they hear, so they know whose voice it is. */
    hello(words: string) {
      if (words.trim() && !isOver()) say(words.trim(), { tellsKept: saysItKeeps(words.trim()) }, TALK.holdsMs.typed)
    },
    /** The others are told that the words are kept, whenever they want them told. */
    sayKept() {
      if (!isOver()) sayKept()
    },
    /** One of your phrases, exactly as it is. One that says you're Deaf is a hello by itself, unless they still have to be told that the words are kept. */
    phrase(words: string) {
      if (isOver()) return
      if (ways().keeps || !/\bdeaf\b/i.test(words)) greets()
      say(words)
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
