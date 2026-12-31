// Several phones on one table, and each writes down what it hears. One sentence stands there once, and belongs to whoever's phone was nearer: there it was louder.
import { disagree } from '../hearing/sure.ts'
import { LINK } from './numbers.ts'
import type { FarHearing } from './says.ts'

const tokens = (words: string) =>
  words
    .toLowerCase()
    .replaceAll('’', "'")
    .replaceAll(/[^\p{L}\p{N}'\s.:]/gu, '')
    .split(/\s+/)
    .map((one) => one.replace(/[.:]+$/, ''))
    .filter(Boolean)
/** How many words of one stand in the other, in the same order. */
function shared(a: readonly string[], b: readonly string[]) {
  let above = Array.from({ length: b.length + 1 }, () => 0)
  for (const one of a) {
    const row = [0]
    for (let j = 1; j <= b.length; j += 1)
      row[j] = one === b[j - 1] ? above[j - 1]! + 1 : Math.max(above[j]!, row[j - 1]!)
    above = row
  }
  return above.at(-1)!
}

type One = {
  who: string
  id: string
  its: FarHearing
  words: string[]
  from: number
  to: number
  isDone: boolean
  /** The end of it was handed on. */ isGiven: boolean
  isShown: boolean
  waits?: ReturnType<typeof setTimeout> | undefined
}
/** `give` gets everything that counts. With no words: what was there of it goes away again. */
export function onlyOnce(give: (who: string, it: FarHearing) => void) {
  let all: One[] = []
  const loud = ({ its }: One) => its.loud ?? 0
  const show = (one: One) => {
    one.isShown = true
    give(one.who, one.its)
  }
  const hide = (one: One) => {
    if (one.isShown) give(one.who, { id: one.id, words: '', isFinal: false })
    one.isShown = false
  }
  const alike = (a: One, b: One) => {
    const [least, most] = [Math.min(a.words.length, b.words.length), Math.max(a.words.length, b.words.length)]
    // Too few words to tell. While one of them is still at it, only the nearer one is shown.
    if (least < LINK.twinWords)
      return !a.isDone || !b.isDone ? true : most <= least + 1 && shared(a.words, b.words) / least >= LINK.twinAlike
    return shared(a.words, b.words) / least >= LINK.twinAlike
  }
  /** Too short to tell, and one of them is still at it. What it becomes decides. */
  const isOpen = (a: One, b: One) =>
    Math.min(a.words.length, b.words.length) < LINK.twinWords &&
    !b.isDone &&
    shared(a.words, b.words) < Math.min(a.words.length, b.words.length)
  const twins = (one: One) =>
    all.filter(
      (other) =>
        other.who !== one.who &&
        other.words.length > 0 &&
        one.from < other.to + (other.isDone ? LINK.twinGapMs : Infinity) &&
        other.from < one.to + LINK.twinGapMs &&
        alike(one, other),
    )

  /** It's finished. Whichever was nearer is the one that stays. */
  function end(one: One) {
    clearTimeout(one.waits)
    one.waits = undefined
    if (one.isGiven) return
    const near = twins(one),
      others = near.filter((other) => !isOpen(one, other))
    // "No" from one, and a louder "yes" that isn't finished yet: nobody is dropped before both of them stand there.
    if (near.length > others.length && performance.now() - one.to < LINK.twinMostMs) {
      one.waits = setTimeout(() => end(one), LINK.twinWaitsMs)
      return
    }
    one.isGiven = true
    // It stands there already, or the nearer one is still at it.
    if (others.some((other) => other.isShown && (other.isGiven || (!other.isDone && loud(other) >= loud(one)))))
      return hide(one)
    const nearer = others
      .filter((other) => other.isDone && !other.isGiven && loud(other) > loud(one))
      .toSorted((a, b) => loud(b) - loud(a))[0]
    if (nearer) {
      hide(one)
      return end(nearer)
    }
    for (const other of others) {
      hide(other)
      if (other.isDone) {
        other.isGiven = true
        clearTimeout(other.waits)
      }
    }
    // Where the two don't agree about a "not" or a number, that's said.
    const unsure = others
        .filter(({ isDone }) => isDone)
        .flatMap(({ its }) => disagree(one.its.words, its.words))
        .filter(({ word }, i, some) => some.findIndex((it) => it.word === word) === i),
      known = one.its.unsure ?? []
    one.its = { ...one.its, unsure: [...known, ...unsure.filter(({ word }) => !known.some((it) => it.word === word))] }
    show(one)
  }

  return {
    /** `isAlone`: nobody else is at this table, so nothing has to be looked at. */
    take(who: string, its: FarHearing, isAlone: boolean, at = performance.now()) {
      if (isAlone) {
        for (const one of all) if (one.who === who) clearTimeout(one.waits)
        all = all.filter((one) => one.who !== who)
        return give(who, its)
      }
      all = all.filter((one) => at - one.to < LINK.twinForgetsMs)
      let one = all.find((other) => other.who === who && other.id === its.id)
      if (!one && all.filter((other) => other.who === who && !other.isDone).length >= LINK.mostUnfinished) return
      if (!one) {
        one = { who, id: its.id, its, words: [], from: at, to: at, isDone: false, isGiven: false, isShown: false }
        all.push(one)
      }
      if (one.isGiven) return
      Object.assign(one, { its, words: tokens(its.words), to: at, isDone: its.isFinal })
      const others = twins(one)
      if (its.isFinal) {
        const isAnybody = all.some(
          (other) => other.who !== who && !other.isGiven && other.from < at && other.to > one.from - LINK.twinGapMs,
        )
        const mine = one
        if (isAnybody) mine.waits = setTimeout(() => end(mine), LINK.twinWaitsMs)
        else end(mine)
        return
      }
      if (others.some((other) => other.isShown && (other.isGiven || loud(other) >= loud(one)))) return hide(one)
      for (const other of others) if (!other.isGiven) hide(other)
      show(one)
    },
    /** They left in the middle of it. */
    gone(who: string) {
      for (const one of all)
        if (one.who === who && !one.isGiven) {
          clearTimeout(one.waits)
          one.isDone = true
          if (one.isShown) {
            one.isGiven = true
            give(who, { ...one.its, isFinal: true })
          }
        }
      all = all.filter((one) => one.who !== who)
    },
    close() {
      for (const one of all) clearTimeout(one.waits)
      all = []
    },
  }
}
