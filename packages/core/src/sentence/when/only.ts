// What a time looks like inside a sentence, so that a hole for one takes nothing else. "Seven tomorrow" fits. "Seven when Maya comes" doesn't, and then it's no plain order.
// These say where a time begins and ends. What it means, only read.ts knows. Written for words in small letters, without the ’ in them.
const BEGINS =
  'about around at before by in next on this today tomorrow tonight monday tuesday wednesday thursday friday saturday sunday noon midnight half quarter'
const WORDS = `${BEGINS} a am an and day days from hour hours hr hrs later min mins minute minutes month months morning afternoon evening night now oclock of oh past pm sec second seconds secs sharp the time to week weeks new year years eve christmas
  zero two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty ninety
  first third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth thirtieth
  january february march april may june july august september october november december jan feb mar apr jun jul aug sep sept oct nov dec`
const any = (words: string) =>
    words
      .split(/\s+/)
      .toSorted((a, b) => b.length - a.length)
      .join('|'),
  /** "7", "7:30", "7pm", "3rd", "24/12" */
  NUMBER = String.raw`\d{1,4}(?:[:./]\d{1,2})?(?:am|pm|st|nd|rd|th|h|m|min|s)?`,
  /** "At one", "from one", and never "the second one". */
  ONE = '(?<=(?:^| )(?:at|past|to|by|around|about|in|for|from|between) )one|one(?= (?:hour|minute|second|week|day))',
  MORE = `(?:[ -](?:${any(WORDS)}|${NUMBER}|${ONE})(?![\\p{L}\\p{N}]))*`
export const A_TIME = `(?:${any(WORDS)}|${NUMBER}|${ONE})(?![\\p{L}\\p{N}])${MORE}`
/** In the middle of other words: "call Mum AT FIVE". A lonely "two" there counts something else. */
export const A_TIME_BETWEEN = `(?:${any(BEGINS)})(?![\\p{L}\\p{N}])${MORE}`
