// "Please don't write this down." Whoever says that to somebody who reads everything means it, so what to press stands right under it. Nothing is stopped by itself: whose words they keep, only they decide.
// Offering it once too often costs nothing. So it takes everything that sounds like it, as long as they aren't telling about themselves ("I didn't write it down").

const WHAT = '(?:this|that|it|me|us|any(?:thing| of (?:this|that))|what (?:i|we)\\b.*)',
  WRITES = `(?:(?:write|writing|writes) (?:${WHAT} down|down ${WHAT}|${WHAT})|(?:record|recording|tape|taping|note|noting) ${WHAT})`,
  /** What comes before it, so that it's asked of you. */ NOT =
    "(?:(?:^|[.!?,;] *|\\b(?:please|so|and|but|just|hey|ok|okay) )(?:don't|do not|never|stop)|you (?:don't|didn't|not|stop)|not)(?: (?:you|even|ever))?"
const ASKS = [
  new RegExp(`${NOT} ${WRITES}`),
  /(?:don't|not) want (?:you to (?:write|record|note|tape|keep)|(?:this|that|it|any of (?:this|that)) (?:to be )?(?:written|recorded|kept|taped|noted))/,
  /\boff the record\b/,
  /\b(?:keep|stays?|leave) (?:this |that |it )?(?:just |strictly |only )?between (?:us|you and me|ourselves|the two of us)\b/,
  /\b(?:take|keep|taking|keeping) no (?:notes|record)\b|(?:don't|do not|stop) (?:take|keep|taking|keeping) (?:any )?(?:notes|(?:a )?records?)\b/,
]
/** They tell it about themselves, or about somebody who isn't here. */
const TELLS =
  /\b(?:i|we|he|she|they|who|nobody|somebody|people) (?:just |really |also )?(?:don't|didn't|do not|did not|never|stopped?)\b/

export function wantsNothingWritten(words: string) {
  const its = words.toLowerCase().replaceAll('’', "'")
  return its.split(/(?<=[.!?])\s+/).some((one) => {
    const told = TELLS.exec(one)
    // "I don't want you to write this down" is told about themselves, and asked of you.
    return ASKS.some((asks, i) => {
      const found = asks.exec(one)
      return found !== null && (i > 0 || !told || told.index > found.index + found[0].length)
    })
  })
}
