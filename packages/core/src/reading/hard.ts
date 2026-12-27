// Which words of a letter are worth a press: the ones someone who learned English second may never have met.
import { COMMON_WORDS } from './common-words.ts'

/** Everyday things that are signed more often than they're written, so a list made from books leaves them out. */
const EVERYDAY =
  'airplane alarm app aunt backpack bathtub battery bedroom bike blanket blender bowl bracelet broccoli brush bus cab candy cereal charger cheese chocolate closet cookie couch cousin crab dentist diaper dishwasher doorbell driveway elevator escalator faucet fever flashlight fork freezer fridge garage garbage garlic grandchild granddaughter grandfather grandma grandmother grandpa grandson grocery haircut hallway headache helmet homework hoodie jeans ketchup keyboard landlord laundry lunchbox microwave mirror motorcycle mum mom dad napkin neighbour nephew niece onion oven pajamas pancake parcel passport password pasta pharmacy pillow pizza playground plumber postman printer puppy refrigerator sandwich scarf scissors shampoo shower sink snack sneaker soap sofa spaghetti spoon stairs stove subway suitcase sunglasses supermarket sweater taxi tenant thermometer tissue toilet tomato toothache toothbrush toothpaste towel truck umbrella upstairs downstairs vacuum vegetarian wallet zipper'
/** These look like an easy word and mean something else: "the premises" isn't more than one premise. */
const MISLEADING = new Set(['premises', 'proceeds'])

let common: Set<string> | undefined
const known = (word: string) => (common ??= new Set(`${COMMON_WORDS} ${EVERYDAY}`.split(' '))).has(word)

/** Short words that aren't on the list are mostly "ok", "hmm" and codes. */
const SHORTEST = 5
const WORD = /[\p{L}’'-]+/gu
/** What an ending was put on: "taps" and "tapped" are "tap", "carries" is "carry", "moving" is "move". */
const ENDINGS: [RegExp, string[]][] = [
  [/ies$|ied$|ier$|iest$|ily$/, ['y']],
  [/(?:es|ed|er|est|ing|able)$/, ['', 'e']],
  [/(?:s|d|r|ly|ness|ful|less|ment)$/, ['']],
]
const PREFIXES = /^(?:un|re)(?=\p{L}{4})/u

/** Everything a word may be a form of. */
function* rootsOf(word: string, depth = 0): Generator<string> {
  yield word
  if (depth > 1) return
  for (const [ending, puts] of ENDINGS) {
    if (!ending.test(word)) continue
    const stem = word.replace(ending, '')
    if (stem.length < 2) continue
    for (const put of puts) yield* rootsOf(stem + put, depth + 1)
    if (/([^aeiou])\1$/.test(stem)) yield* rootsOf(stem.slice(0, -1), depth + 1)
  }
  if (depth === 0 && PREFIXES.test(word)) yield* rootsOf(word.replace(PREFIXES, ''), 1)
}

export function isHard(word: string) {
  // A capital is mostly a name, and names aren't in any dictionary. "Don't" and "twenty-one" are made of easy words.
  if (word.length < SHORTEST || !/^[a-z]+$/.test(word)) return false
  if (MISLEADING.has(word)) return true
  for (const root of rootsOf(word)) if (known(root)) return false
  return true
}

export type Run = { text: string; isHard?: boolean }

/** The same words, with the hard ones on their own. */
export function hardWordsIn(text: string): Run[] {
  const runs: Run[] = []
  let at = 0
  for (const { index, 0: word } of text.matchAll(WORD)) {
    // Nothing inside an address or a code is a word.
    if (!isHard(word) || /[@/_\d.]$/.test(text.slice(0, index)) || /^(?:[@/_\d]|\.\p{L})/u.test(text.slice(index + word.length))) continue
    if (index > at) runs.push({ text: text.slice(at, index) })
    runs.push({ text: word, isHard: true })
    at = index + word.length
  }
  if (at < text.length) runs.push({ text: text.slice(at) })
  return runs
}
