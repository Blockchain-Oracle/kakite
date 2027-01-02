// Somebody signs the short version, and the long one stands on the screen. Which of its sentences is this one about? Only said when it's sure: a wrong one in strong lime would be worse than none.
const A_WORD = /\p{L}{3,}|\d[\d.,:]*\d|\d/gu,
  /** "a month" and "monthly", "answer" and "answering": what begins the same is the same. */ STEM = 4,
  A_NUMBER = 3,
  A_NAME = 2,
  LEAST = 0.4,
  /** So much better than the next best one. */ LEAD = 0.12
const LITTLE = new Set(
  'the and for you your our are was were with that this from have has had not but they them their will would can could his her its who what when where how why all any one out into than then there here been being does did about just only very more most some'.split(
    ' ',
  ),
)

const weigh = (sentence: string) => {
  const found = new Map<string, number>()
  for (const { 0: word, index } of sentence.matchAll(A_WORD)) {
    if (/\d/.test(word)) found.set(word.replaceAll(/[.,](?=\d{3}\b)/g, '').replace(/[.,]0+$/, ''), A_NUMBER)
    else if (!LITTLE.has(word.toLowerCase()))
      found.set(word.toLowerCase().slice(0, STEM), index > 0 && /^\p{Lu}/u.test(word) ? A_NAME : 1)
  }
  return found
}

export function madeFrom(said: string, of: readonly string[]): number | undefined {
  const exact = of.indexOf(said)
  if (exact !== -1) return exact
  const its = weigh(said),
    all = [...its.values()].reduce((sum, one) => sum + one, 0)
  if (!all) return undefined
  const [best, next] = of
    .map((one, at) => {
      const theirs = weigh(one)
      return { at, shares: [...its].reduce((sum, [word, weight]) => sum + (theirs.has(word) ? weight : 0), 0) / all }
    })
    .toSorted((a, b) => b.shares - a.shares)
  return best && best.shares >= LEAST && best.shares - (next?.shares ?? 0) >= LEAD ? best.at : undefined
}
