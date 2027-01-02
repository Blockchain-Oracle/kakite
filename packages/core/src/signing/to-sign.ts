// What gets signed: a text, one sentence at a time. Under the signer always stand the words exactly as they were written.
import { toSay } from '../asking/answers.ts'
import { bareName } from '../kept/thing.ts'
import { SIGNER } from './numbers.ts'

export type Part = {
  /** As it's written. */ says: string
  /** The same, the way it can be signed: "$14.50" was signed "14", and then "50". */ signs: string
}

const MONEY: Record<string, [whole: string, small: string]> = {
  $: ['dollars', 'cents'],
  '€': ['euros', 'cents'],
  '£': ['pounds', 'pence'],
  '₦': ['naira', 'kobo'],
  '₹': ['rupees', 'paise'],
  '¥': ['yen', ''],
  'GH₵': ['cedis', 'pesewas'],
}
const COIN = 'GH₵|[$€£₦₹¥]',
  NUMBER = '\\d(?:[\\d.,]*\\d)?',
  MANY = '(?:\\s?(thousand|million|billion|trillion|k|m|bn)\\b)?'
/** Before the number or after it: "$50", "50 €". */
const AMOUNT = new RegExp(`(${COIN})\\s?(${NUMBER})${MANY}|(${NUMBER})${MANY}\\s?(${COIN})(?!\\s?\\d)`, 'gi')
const BIG: Record<string, string> = { k: 'thousand', m: 'million', bn: 'billion' }
/** 1,200.50 and 1.200,50 are the same amount, written in two countries. What stands behind the last mark is only a part of one when it isn't three long. */
function apart(number: string, isMany: boolean): [whole: string, small: string | undefined] {
  const [, before = number, mark, after = ''] = /^(.*)([.,])(\d+)$/.exec(number) ?? [],
    isPart =
      mark !== undefined &&
      (after.length !== 3 ||
        /^0?$/.test(before) ||
        (isMany && mark === '.') ||
        (/[.,]/.test(before) && !before.includes(mark)))
  return isPart ? [before.replaceAll(/[.,]/g, '') || '0', after] : [number.replaceAll(/[.,]/g, ''), undefined]
}
const one = (count: string, name: string) =>
  Number(count) === 1
    ? name.replace(/^pence$/, 'penny').replace(/^(dollar|euro|pound|cent|cedi|rupee|pesewa)s$/, '$1')
    : name

/** Nobody spells a whole address on their fingers. It stands there to be read. */
const LINK = /\b(?:https?:\/\/|www\.)[^\s<>)\]]*[^\s<>)\].,!?;:]/gi,
  EMAIL = /[^\s<>()@,;:]+@[^\s<>()@,;:]+\.\p{L}{2,}/gu
const A_NUMBER = '(?=\\s?(?:GH₵|[$€£₦₹¥])?\\s?\\d)',
  aNumberAfter = (mark: string) => new RegExp(`${mark}${A_NUMBER}`, 'g')
/** Dropped, these turn a sentence into its opposite, so they're said in words. A ">" that begins a line, with a space behind it, only says who wrote it. */
const MARKS: [RegExp, string][] = [
  // A heart.
  [/<3+(?=\s*(?:$|[!.,?)]))/gm, ' '],
  [aNumberAfter('(?:<=|≤)'), ' at most '],
  [aNumberAfter('(?:>=|≥)'), ' at least '],
  [aNumberAfter('<'), ' less than '],
  [/^\s*>\s/gm, ' '],
  [aNumberAfter('>'), ' more than '],
  [aNumberAfter('[~≈]'), ' about '],
  [aNumberAfter('±'), ' plus or minus '],
  [aNumberAfter('(?<=^|\\s)[-−]'), ' minus '],
  [/(?<=\d)\s?–\s?(?=(?:GH₵|[$€£₦₹¥])?\d)/g, ' to '],
  [/(?<=\d)\+(?!\s?\d)/g, ' or more'],
  [/(?<=\d)\s?°(?:\s?[CF]\b)?/g, ' degrees'],
]
const WHICH = ['first', 'second', 'third', 'fourth', 'fifth']
const siteOf = (link: string) =>
  link
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .split(/[/?#]/)[0]

/** `addresses`: every one in the whole text. With more than one, which of them is meant has to be seen too. */
const asSigned = (words: string, addresses: string[]) =>
  MARKS.reduce(
    (said, [mark, is]) => said.replaceAll(mark, is),
    toSay(words)
      .replaceAll(LINK, (link) => `the link to ${siteOf(link)}`)
      .replaceAll(
        EMAIL,
        (address) =>
          `the ${addresses.length > 1 ? `${WHICH[addresses.indexOf(address)] ?? 'other'} ` : ''}email address`,
      ),
  )
    .replaceAll(
      AMOUNT,
      (
        _,
        first: string | undefined,
        after: string | undefined,
        bigAfter: string | undefined,
        ahead: string | undefined,
        bigAhead: string | undefined,
        last: string | undefined,
      ) => {
        const [name, little] = MONEY[(first ?? last)!.toUpperCase()]!,
          big = bigAfter ?? bigAhead,
          [count, small] = apart((after ?? ahead)!, Boolean(big))
        if (big) return `${count}${small ? ` point ${small}` : ''} ${BIG[big.toLowerCase()] ?? big} ${name}`
        if (small && small.length > 2) return `${count} point ${small} ${name}`
        const isOnlySmall = !Number(count) && Number(small) > 0 && little
        return [
          !isOnlySmall && `${count} ${one(count, name)}`,
          small && Number(small) && little
            ? `${Number(small.padEnd(2, '0').slice(0, 2))} ${one(small.padEnd(2, '0'), little)}`
            : '',
        ]
          .filter(Boolean)
          .join(' and ')
      },
    )
    .replaceAll(/(?<=\d),(?=\d{3}\b)/g, '')
    // A day like 29.12. and a version like 1.2.3 aren't numbers with a point.
    .replaceAll(/(?<![\d.])(\d+)\.(\d+)(?![\d.])/g, '$1 point $2')
    .replaceAll(/(?<=\d)\s?%/g, ' percent')
    .replaceAll(/#(?=\d)/g, 'number ')
    .replaceAll(/\s&\s/g, ' and ')
    .replaceAll(/[“”"*_~`|<>→•]/g, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim()

/** Sign-Speak holds back what has no end, until the next one comes. */
const ended = (signs: string) => {
  const last = signs.replace(/[^\p{L}\p{N}]+$/u, '')
  return last && `${last}${/[?!](?=[^\p{L}\p{N}]*$)/u.exec(signs)?.[0] ?? '.'}`
}

/** A point after these doesn't end a sentence. */
const GOES_ON = /(?:^|[\s(])(?:dr|mrs?|ms|prof|st|no|vs|approx|e\.g|i\.e|etc|a\.m|p\.m|\p{Lu})\.\s*$/iu
let cutter: Intl.Segmenter | undefined

/** Nothing comes back when there's nothing in it that can be signed: only a 🎉, for example. */
export function partsOf(text: string): Part[] {
  cutter ??= new Intl.Segmenter('en', { granularity: 'sentence' })
  const parts: Part[] = [],
    addresses = [...new Set(text.match(EMAIL))]
  for (const line of text.split(/\n+/)) {
    let before = ''
    for (const { segment } of cutter.segment(line)) {
      before += segment
      if (GOES_ON.test(before) && before.length < line.length) continue
      parts.push({ says: before.trim(), signs: ended(asSigned(before, addresses)) })
      before = ''
    }
    if (before.trim()) parts.push({ says: before.trim(), signs: ended(asSigned(before, addresses)) })
  }
  return parts.filter(({ signs }) => /[\p{L}\p{N}]/u.test(signs))
}

export const secondsFor = (parts: Part[]) =>
  Math.ceil(parts.reduce((sum, { signs }) => sum + signs.length, 0) / SIGNER.lettersASecond)
/** Short enough that nobody wants it shorter. */
export const isShort = (parts: Part[]) => parts.length <= SIGNER.shortParts && secondsFor(parts) <= SIGNER.shortSeconds

/* ---------- asking for it, and what you can say while somebody signs to you ---------- */

const POLITE = '(?:(?:ok|okay|please|now|hey|kakite|can you|could you|will you) )*',
  DONE = '(?: (?:please|now|again))*'
const WHAT =
  '(?:it|this|that|these|those|(?:this|that|the|my) (?:one|message|email|mail|letter|page|text|picture|answer|note|card))'
const FOR_ME = '(?: (?:to|for) me| back(?: to me)?)?',
  IN_SIGNS = '(?: in (?:sign(?:s| language)?|asl))?'
const SIGN = new RegExp(
  `^${POLITE}(?:sign ${WHAT}${FOR_ME}${IN_SIGNS}|(?:show|tell|give|say|explain) (?:me )?${WHAT}(?: to me)? in (?:sign(?:s| language)?|asl)|in (?:sign(?:s| language)|asl))${DONE}$`,
)
const ALL = new RegExp(
  `^${POLITE}(?:sign |show )?(?:me )?(?:all of (?:it|this|that)|everything|the whole (?:thing|message|email|letter|page|text))${FOR_ME}${IN_SIGNS}${DONE}$`,
)

/** The usual ways to ask for it. In any other words it's for the writer. */
export const asksToSign = (words: string) =>
  SIGN.test(bareName(words)) || (/\bsign\b/.test(bareName(words)) && ALL.test(bareName(words)))

const DRAW = new RegExp(
  `^${POLITE}(?:let me |i (?:want|need) to |i ?will |ill |can i )(?:draw (?:a (?:line|circle) )?a?round|circle) (?:it|this|that|something|one)${DONE}$`,
)
/** "Let me draw round it": then their mouse is the pen, and what's inside the line is "this". */
export const asksToDraw = (words: string) => DRAW.test(bareName(words))

/** "All of it", and not only what matters most in it. */
export const asksForAll = (words: string) => ALL.test(bareName(words))

export type ToSigner =
  | 'link'
  | 'again'
  | 'back'
  | 'slower'
  | 'usual'
  | 'bigger'
  | 'smaller'
  | 'wait'
  | 'go on'
  | 'all'
  | 'stop'
const TO_SOMEBODY = '(?: (?:to|with) .+)?',
  SIGNED = '(?:signed|in (?:sign(?:s| language)|asl))'
const TO_SIGNER: [ToSigner, RegExp][] = [
  // "Send it to Tola" can be the letter itself, so the signs have to be in it.
  [
    'link',
    new RegExp(
      `^(?:send|share|give) (?:${WHAT}${TO_SOMEBODY} ${SIGNED}|${WHAT} ${SIGNED}${TO_SOMEBODY}|(?:the|these|this) (?:signs|signing|signed (?:one|version|video))${TO_SOMEBODY})$|^(?:make|give me|get me) (?:me )?a link(?: (?:of|for|to) .+)?$`,
    ),
  ],
  ['all', ALL],
  [
    'again',
    /^(?:(?:sign|show|say|do) (?:it |that |this |me )?)?(?:once more|one more time|again|repeat(?: (?:it|that|this))?)$/,
  ],
  [
    'back',
    /^(?:go )?back(?: a (?:bit|little))?$|^(?:the )?(?:last|previous|one before)(?: (?:one|sentence))?(?: again)?$/,
  ],
  [
    'slower',
    /^(?:(?:sign|go) )?(?:a (?:bit|little) )?(?:slower|slow|slowly|slow down|more slowly|not so fast|too fast)$/,
  ],
  [
    'usual',
    /^(?:(?:sign|go) )?(?:a (?:bit|little) )?(?:faster|quicker|too slow|(?:at )?(?:the )?(?:usual|normal)(?: speed)?|speed up)$/,
  ],
  ['bigger', /^(?:(?:sign |make (?:it|them|her|him) |you )?(?:a (?:bit|little) )?(?:bigger|larger)|too small)$/],
  ['smaller', /^(?:(?:sign |make (?:it|them|her|him) |you )?(?:a (?:bit|little) )?smaller|too big)$/],
  ['wait', /^(?:wait|pause|hold on|hold it|one moment|one second|wait a (?:moment|second|minute|bit))$/],
  ['go on', /^(?:go on|carry on|continue|keep going|play|resume|next)$/],
  [
    'stop',
    /^(?:stop|stop it|stop signing|enough|thats enough|thats all|done|im done|close|close it|never ?mind|thank you|thanks)$/,
  ],
]
/** What it means to whoever is signing to you. Anything else isn't for them. */
export function saidToSigner(words: string): ToSigner | undefined {
  const bare = bareName(words)
    .replace(/^(?:(?:ok|okay|please|now) )+/, '')
    .replace(/ please$/, '')
  return TO_SIGNER.find(([, how]) => how.test(bare))?.[0]
}
/** "Send this signed to Tola": who gets it, the way they said it. */
export const whoGetsIt = (words: string) =>
  /\b(?:to|with|for)\s+(?!me\b)([^,.;:!?]+?)(?:[,\s]+(?:signed|please|in\s+(?:sign(?:s|\s+language)?|asl)))*[.!?\s]*$/i
    .exec(words)?.[1]
    ?.trim()
