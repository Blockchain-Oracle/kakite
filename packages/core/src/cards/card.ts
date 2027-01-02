// A card: something other people will see, or that can't be undone. It waits for a yes, and says where it stands until the end.
import { z } from 'zod'
import type { AnAnswer } from '../asking/an-answer.ts'
import type { Moved } from '../day/moved.ts'
import { Ended, Holds } from '../deeds/pressing.ts'
import type { Awaits } from '../inbox/awaits.ts'
import type { Said } from './tone.ts'
import { bareName } from '../kept/thing.ts'

/** Between the yes and the sending. So long it can be taken back, because nothing has left. */
export const LEAVES_AFTER_MS = 5_000
/** Hands up stops the line. After this long, ask for a new yes. */
export const HOLD_UP_TO_MS = 30_000
export const REREAD_WITHIN_MS = 40_000
/** Throwing one away can be taken back for a moment. The job it's from only goes on after that, or it would say that it was thrown away while it lies there again. */
export const UNDROP_WITHIN_MS = 8_000
/** With no answer from the app after this long, it says that it's checking. */
export const CHECKING_AFTER_MS = 10_000
/** After this long it's asked once more: they may have answered in another way by now. Guess. */
export const STILL_FRESH_MS = 12 * 3_600_000
/** Things of one job, on one card together. */
export const MOST_TOGETHER = 20
export const MOST_ABOUT = 300,
  MOST_OF_THEIRS = 400,
  MOST_ON_CARD = 50_000

/**
 * `counting`: they said yes, and it can still be taken back. `sending`: it's on its way, and nobody has answered yet.
 * `unsure`: nobody knows if it went. Then it's never sent again by itself. `left`: still nobody knows, and they left it at that. `gone`: thrown away.
 */
export type Stands = 'waiting' | 'counting' | 'sending' | 'sent' | 'not-sent' | 'unsure' | 'left' | 'gone'

export type Reader = {
  name: string
  /** Small, under the name. */ address?: string
  /** It was found in an email or on a page, and doesn't come from them. */ found?: boolean
  /** Their own word for them: "Dad". It stands big on the card. */ called?: string
  /** Nothing went there from here yet, so the whole name stands there too, and a wrong one is seen. `wrote`: they wrote there themselves before, and that's how it was found. */
  first?: 'new' | 'wrote'
}

/** One more thing on it that others will see: "When", "Saturday 2 January, 7:00 PM". */
export type Detail = { name: string; is: string }

export type Card = {
  id: string
  /** This change's place in its owner's own count, the same one that their notes have. */
  n: number
  /** Changes with an edit or approval, independent of provider draft bookkeeping. */
  attempt: number
  group?: string
  /** Same confirmed recipient, app and original sign-in. Only for folding saved messages on this owner's devices. */
  correspondence?: string
  /** A separate, manually approved message after the first one went out. */
  correctionOf?: string
  /** A deleted receipt still records a terminal send, never a discarded approval. */
  forgotten?: true
  /** What the yes does, as the button says it: "Send". */
  does: string
  app?: string
  /** What that app is called where its logo is. */
  logo?: string
  /** Which of their accounts there, when they have two. */
  account?: string
  /** They've said this may always go. It only waits until what they signed was read a second time: so many things, and they can have signed them on several devices. */
  always?: number
  to: Reader[]
  about?: string
  /** What they wrote, when this answers them. Word for word, or it isn't there. */
  asked?: string
  more?: Detail[]
  /** It's one press away in a window on this one computer of theirs, and only that one can do it. `begun`: it's at it. */
  here?: {
    device: string
    holds: string
    begun?: boolean
    /** The words lie in a box right in front of them, so the card only says who gets them. */ inBox?: true
    /** All of it can be read in that window. As long as it's in front of them, no card has to say it again. */ isSeen?: true
  }
  /** Something in their calendar gets another time, and whoever is in it hears of that. */
  moved?: Moved
  /** It went out, it asks something, and nobody has answered yet. */
  awaits?: Awaits
  /** What it takes away can't be put back. */
  forGood?: boolean
  /** Its words can't be changed here: there are none in that app, or they were made from the rest. */
  fixed?: boolean
  words: string
  /** All it could say, this one too: the one that goes is the one whose words are on the card. Picking another is a change like any other. */
  answers?: AnAnswer[]
  /** The same said warmer or shorter, theirs first. Picking one is a change like any other. */
  ways?: Said[]
  /** It lies in that app's own drafts too. `isTheirs`: they've changed it there, so it stays. `isGone`: it isn't there any more, and only they know if they sent it from there. */
  draft?: { link?: string; isTheirs?: boolean; isGone?: boolean }
  /** They sent it themselves, from that app's own drafts. When, if the app says so. */
  sentThere?: string | true
  /** Stands for everything on it that others will see. A yes is for exactly this. */
  print: string
  stands: Stands
  /** How much time is left, when it was asked. Clocks on two devices don't agree. */
  leavesIn?: number
  sendingFor?: number
  /** What the app said, when it didn't take it. */
  why?: string
  /** The app itself turned it down as it stands. The same press would end the same, so the words are there to take along. */
  refused?: true
  /** The thing itself, to open. */
  link?: string
  madeAt: string
  /** When its words last changed. */
  changedAt: string
  /** When it came to stand like this. */
  stoodAt: string
}

const id = z.uuid(),
  print = z.string().min(1).max(100)
const revision = z.int().nonnegative()
const attempt = z
  .array(z.strictObject({ id, print, attempt: revision }))
  .min(1)
  .max(MOST_TOGETHER)
export const ForgetReceipt = z.strictObject({ id, print, n: z.int().nonnegative() })
export type ForgetReceipt = z.infer<typeof ForgetReceipt>
const words = z
  .string()
  .trim()
  .min(1)
  .max(MOST_ON_CARD)
  .refine((said) => !said.includes('\0'))
export const ToCards = z.discriminatedUnion('do', [
  /** `old`: they've seen that it's from another day, and still want it. */
  z.strictObject({
    do: z.literal('yes'),
    cards: z
      .array(z.strictObject({ id, print, attempt: revision.optional() }))
      .min(1)
      .max(MOST_TOGETHER),
    old: z.boolean().optional(),
  }),
  /** Only after watching the countdown on this device. A late reply must never release or undo another yes. */
  z.strictObject({ do: z.literal('release'), cards: attempt }),
  z.strictObject({ do: z.literal('stop'), cards: attempt }),
  z.strictObject({ do: z.literal('back'), ids: z.array(id).min(1).max(MOST_TOGETHER) }),
  /** `also`: others with it, in one step. So they never stand there half changed or half thrown away. */
  z.strictObject({
    do: z.literal('change'),
    id,
    print,
    words,
    also: z.array(z.strictObject({ id, print })).max(MOST_TOGETHER).optional(),
  }),
  z.strictObject({ do: z.literal('clarify'), id, print, attempt: revision, words, counting: z.boolean() }),
  z.strictObject({ do: z.literal('correct'), id, print, attempt: revision, words }),
  z.strictObject({
    do: z.literal('drop'),
    id,
    attempt: revision.optional(),
    also: z
      .array(z.strictObject({ id, attempt: revision }))
      .max(MOST_TOGETHER)
      .optional(),
  }),
  z.strictObject({ do: z.literal('undrop'), id, also: z.array(z.strictObject({ id })).max(MOST_TOGETHER).optional() }),
  /** They were asked whether to remind whoever hasn't answered. That's asked once, whatever they say. */
  z.strictObject({ do: z.literal('told'), id }),
  /** The same question to several. `seen`: everybody has answered, and they know. `over`: they don't wait for it any more, and `on` takes that back. */
  z.strictObject({
    do: z.literal('round'),
    ids: z.array(id).min(1).max(MOST_TOGETHER),
    is: z.enum(['seen', 'over', 'on']),
  }),
  /** It's in front of them again, and it also lies in that app's drafts. They may have sent it from there meanwhile. */
  z.strictObject({ do: z.literal('look'), id }),
  /** They looked themselves, or don't mind. */
  z.strictObject({ do: z.literal('looked'), id, found: z.enum(['there', 'not there', 'whatever']) }),
  /** "Send", with words in a box in another app. Their computer has found the button, and holds it. */
  z.strictObject({ do: z.literal('ready'), id, device: z.string().min(1).max(80), holds: Holds }),
  /** Their computer is about to press it. Once for each yes. */
  z.strictObject({ do: z.literal('begin'), id, device: z.string().min(1).max(80) }),
  /** And this is what it saw then. `there` also counts before a yes: they pressed it themselves. */
  z.strictObject({ do: z.literal('ended'), id, device: z.string().min(1).max(80), how: Ended }),
])
export type ToCards = z.infer<typeof ToCards>

/** Something nobody told Kakite stands in the words as a question: "It costs [how much?]." A bracket of any other kind is only a bracket. Greek asks with a ";". */
const A_GAP = /(?<!\[)\[(?!\[)[^[\]\n]{1,80}[?？؟;;]\](?!\])/gu
/** What's still open in it, with the brackets. Until it's filled in, or left out, nothing goes. */
export const gapsIn = ({ words: its, fixed }: Pick<Card, 'words' | 'fixed'>) =>
  fixed ? [] : [...new Set([...its.matchAll(A_GAP)].map(([gap]) => gap))]
/** "[how much?]" is "How much?". */
export const gapSays = (gap: string) => {
  const inside = gap.slice(1, -1).trim()
  return inside.charAt(0).toUpperCase() + inside.slice(1)
}
/** Small words. A sentence of its own begins with a capital, and these have none in the middle of one. Names keep theirs. */
const SMALL =
  /^(?:on|in|at|by|to|for|from|with|without|until|before|after|around|about|the|a|an|my|your|his|her|our|their|this|that|next|last|every|some|maybe|not|no|yes|today|tomorrow|tonight|now|soon|later|early|half|quarter|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/i
/** Signed, a short answer is often read as a whole sentence: "It’s on Friday." */
const ITS = /^(?:it[’']?s|it is|it was|that[’']?s|that is) (?=\S)/i
/** The word is there already: "until [what time?]" and "at two", "can we say [what time?]" and "at two". */
const HAS_ITS_WORD = /\b(?:for|from|until|till|by|after|before|around|about|at|on|in|say|make it|do|try|suggest) $/i,
  ITS_WORD = /^(?:at|on) (?=\S)/i
const beginsOne = (its: string, at: number) => /(?:^|[.!?。？！؟]\s*|\n\s*)$/u.test(its.slice(0, at))
/** What they said, in its place. A sentence of its own ends with a point, and in there it's only a part of one. */
export const filledIn = (its: string, gap: string, said: string) => {
  const part = said
    .trim()
    .replace(ITS, '')
    .replace(/(?<!\.)[.。]$/u, '')
  return its.replaceAll(gap, (_, at: number) => {
    const word = HAS_ITS_WORD.test(its.slice(0, at)) ? part.replace(ITS_WORD, '') : part,
      first = word.charAt(0),
      begins = beginsOne(its, at) ? first.toUpperCase() : SMALL.test(word) ? first.toLowerCase() : first
    return begins + word.slice(1)
  })
}
/** Without the sentence it stands in. Nothing when that was all there is. */
export function leftOut(its: string, gap: string): string | undefined {
  const cut = (line: string) =>
    line.includes(gap)
      ? [...new Intl.Segmenter('en', { granularity: 'sentence' }).segment(line.replaceAll(gap, OPEN))]
          .map(({ segment }) => segment)
          .filter((one) => !one.includes(OPEN))
          .join('')
          .trimEnd()
      : line
  const left = its
    .split('\n')
    .map((line) => ({ was: line, is: cut(line) }))
    .filter(({ was, is }) => is || !was.trim())
    .map(({ is }) => is)
    .join('\n')
    .replaceAll(/\n{3,}/g, '\n\n')
    .trim()
  return left || undefined
}
/** Stands for it while the sentences are told apart, because its question mark would end one. */
const OPEN = '\uE000'

/** An answer to what's open is short. Anything longer is something they want done with it, and so is a question, a sentence of its own, or a word that asks for a change. */
const A_SHORT_ANSWER = 8,
  A_WISH =
    /^(?:(?:please|no|ok|okay|and|now) )*(?:make|change|write|rewrite|put|use|remove|add|undo|go back|try|show|give|say it|i|im|ill|ive|he|she|we|they|you|shorter|longer|warmer|kinder|nicer|colder|friendlier|simpler|easier|official|again|more|less|too)\b/,
  LEAVE = /^(?:please )?(?:leave|take) (?:it|that|this|that part|this part) out(?: please)?$/
const NOTHING_LEFT = 'Then nothing would be left. Tell me that part, or throw it away.'
/** They said this with something open in front of them. Nothing at all when it isn't for that, and no words when it can't be done: then it only says why. */
export function saidToGap(its: string, gap: string, said: string): { words?: string; says: string } | undefined {
  const bare = bareName(said)
  if (
    saidToCard(said) ||
    couldBeSend(said) ||
    said.trim().split(/\s+/).length > A_SHORT_ANSWER ||
    /[?？؟]$/u.test(said.trim()) ||
    A_WISH.test(bare)
  )
    return undefined
  if (LEAVE.test(bare)) {
    const rest = leftOut(its, gap)
    return rest ? { words: rest, says: 'Left out' } : { says: NOTHING_LEFT }
  }
  return bare ? { words: filledIn(its, gap, said), says: 'It’s in' } : undefined
}

export const isWaiting = ({ stands }: Pick<Card, 'stands'>) => stands === 'waiting' || stands === 'not-sent'
/** Something is happening with it right now. */
export const isGoing = ({ stands }: Pick<Card, 'stands'>) => stands === 'counting' || stands === 'sending'
export const isOver = ({ stands }: Pick<Card, 'stands'>) => stands === 'sent' || stands === 'left'
export const isOld = ({ changedAt }: Pick<Card, 'changedAt'>, now = Date.now()) =>
  now - Date.parse(changedAt) > STILL_FRESH_MS

/* ---------- what they sign or type with a card in front of them. Only these exact words count: "looks good" isn't "send", and "don't send it" even less ---------- */

const SEND =
  /^(?:(?:yes|ok|okay|now|please|just) )*send(?: (?:it|this|that|them|these|both|all|all of them|the message|the email))?(?: (?:now|please|off))*$/
const BACK =
  /^(?:(?:no|wait|please) )*(?:stop|wait|no|cancel|take it back|dont send|stop sending|cancel)(?: (?:it|that|this|them|please|now))*$/
const DROP = /^(?:please )?(?:throw|delete|discard)(?: (?:it|this|that))?(?: away)?(?: please)?$/
/**
 * Signed, SEND moves towards somebody, and the reader always writes a person into it: "Send him", "I'll send it to you", "Don't send her".
 * With the card in front of them that's this card. Anywhere else it's a message like any other.
 */
const WHOM = '(?:it|this|that|them|these|both|all|him|her|you|us|me)',
  SENDING = `send(?: ${WHOM})?(?: (?:the|your|my|a) (?:message|email|letter))?(?: to ${WHOM})?(?: (?:now|please|off))*$`
const SIGNED_SEND = new RegExp(
  `^(?:(?:yes|ok|okay|now|please|just) )*(?:(?:ill|i will|im going to|i am going to) )?${SENDING}`,
)
const SIGNED_BACK = new RegExp(
  `^(?:(?:no|wait|please) )*(?:(?:dont|do not|not|never|stop) ${SENDING}|(?:wait|hold on)(?: a (?:minute|moment|second))?$)`,
)
/** A yes or a no is short. Anything longer is something they want to say. */
const A_SHORT_YES = 8,
  A_NO = /\b(?:dont|not|never|no|wont|cant|didnt)\b/,
  isAboutSending = (bare: string) => {
    const all = bare.split(' ')
    return all.length <= A_SHORT_YES && all.some((word) => word === 'send' || word === 'sent')
  }
/** What reads best as "send", measured: right every time, when "send it" often isn't. So that's what the page asks for. */
export const SIGN_TO_SEND = 'Sign “send the message”'

/**
 * Read live, a yes is often another short sentence with "send" in it, and "don't send it" came back as "I'll send it to her" 3 times out of 12.
 * So for something that really goes out, this is only a question. The film answers it: there "don't" was never lost.
 */
export function couldBeSend(said: string) {
  const what = saidToCard(said, true)
  return what === 'send' || (!what && isAboutSending(bareName(said)))
}

/** "Yes, that's fine" in front of a card. It sounds like a yes, and nothing ever goes out on it: it says how it does go. */
const A_NOD =
  /^(?:yes|yeah|yep|ok|okay|perfect|great|good|fine|right|correct)?(?: ?(?:yes|ok|okay|thats|that is|its|it is|looks|all|very|so|just|perfect|great|good|fine|right|correct))*$/
export const isANod = (said: string) => {
  const bare = bareName(said)
  return bare !== '' && A_NOD.test(bare)
}

/** `inFront`: it was signed, and with that card open. Any "not" beside "send" is a no then, however the rest came out: a no costs nothing. */
export function saidToCard(said: string, inFront = false): 'send' | 'back' | 'drop' | undefined {
  const bare = bareName(said)
  if (SEND.test(bare) || (inFront && SIGNED_SEND.test(bare))) return 'send'
  if (
    BACK.test(bare) ||
    (inFront &&
      (bare === 'dont' || bare === 'do not' || SIGNED_BACK.test(bare) || (isAboutSending(bare) && A_NO.test(bare))))
  )
    return 'back'
  return DROP.test(bare) && bare !== 'throw' ? 'drop' : undefined
}
/** What they mean by it, if it's about something that waits. Read from signing it may be a little different from the exact words. */
export const saidAbout = (said: string, isSigned: boolean, wentOut: boolean) => {
  const exactly = saidToCard(said)
  return { what: exactly ?? (isSigned && !wentOut ? saidToCard(said, true) : undefined), exactly: Boolean(exactly) }
}
