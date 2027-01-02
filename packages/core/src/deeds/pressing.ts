// Using an app by its own boxes and buttons, for somebody who isn't at its keyboard. A device goes one step at a time: it looks, asks which piece comes next, does that, and looks again.
// What's written only ever comes from what they asked for. A window can't say anything about that, only which piece it's for.
import { z } from 'zod'
import type { Leaving } from '../asking/held.ts'
import { Sees } from '../asking/seeing.ts'

/** So many times it looks and asks what comes next. */
export const MOST_STEPS = 10
export const MOST_WRITES = 8,
  MOST_WRITTEN = 20_000,
  MOST_FIND = 5
const line = (most: number) => z.string().trim().min(1).max(most)

/** What has to be done there. */
export const Task = z.strictObject({
  goal: line(2_000),
  /** To look for: "Dad". It only ever goes into a box that searches. */
  find: z.array(line(200)).max(MOST_FIND).optional(),
  /** What belongs in which box. */
  writes: z
    .array(z.strictObject({ what: line(80), words: line(MOST_WRITTEN) }))
    .max(MOST_WRITES)
    .optional(),
  /** Somebody else will see what's written. */
  others: z.boolean(),
})
export type Task = z.infer<typeof Task>

/** `safe`: only they see it, and it can be taken back. `waits`: others would see it, or it can't be undone. `theirs`: money, a password, a permission. */
export const RISKS = ['safe', 'waits', 'theirs'] as const
export type Risk = (typeof RISKS)[number]
/** Which of their own words. */
export type Text = { find: number } | { writes: number }
export type Next =
  /** `words`: when it's a link in the middle of a sentence. `to`: the piece with the name of the chat or the person it goes to. */
  | { does: 'press'; piece: number; words?: string; risk: Risk; to?: number }
  | { does: 'write'; piece: number; text: Text }
  /** The Return key, in this box. `risk` as for a press. */
  | { does: 'enter'; piece: number; risk: Risk; to?: number }
  /** Scrolls it into view. */
  | { does: 'show'; piece: number }
  /** They fit equally well. */
  | { does: 'which'; pieces: number[] }
  | { does: 'done' }
  | { does: 'cannot'; why: string }

/** What happened with an earlier step: names of buttons, and never what else was there. */
export const Before = z.strictObject({ did: z.string().max(400), changed: z.boolean() })
export type Before = z.infer<typeof Before>
export const ToPress = z.strictObject({
  task: Task,
  app: z.string().max(200),
  sees: Sees,
  before: z.array(Before).max(MOST_STEPS),
  /** Which of `writes` are in a box by now. */
  isIn: z.array(z.int().nonnegative()).max(MOST_WRITES),
  /** What was written there earlier for the same request. It can still lie in its box. */
  wrote: z.array(z.string().max(MOST_WRITTEN)).max(MOST_WRITES).optional(),
})
export type ToPress = z.infer<typeof ToPress>

/* ---------- lists that can only make it more careful. Without them everything still works the same way ---------- */

/** What's put before the word that counts: "Yes, delete it", "Slide to pay", "Click here to unsubscribe". */
const BEFORE_IT =
  /^(?:(?:yes|no|ok|okay|sure|please|i want to|i['’]d like to|(?:click|tap|press)(?: here)? to|(?:hold|slide|swipe|continue|proceed) to|permanently|save (?:and|&)|quick|now)(?![\p{L}\p{N}])[,!.:]*\s*)+/iu
/** At the start, also of an item in a menu. */
const MONEY =
  /(?:^|> )(?:pay|buy|purchase|order now|place (?:your |my |the )?order|check ?out|subscribe|donate|tip|transfer|withdraw|deposit|bid|bet|trade|sell|top ?up|confirm (?:and |& )?pay)\b/i
/** These say it wherever they stand. */
const MONEY_SAID =
  /\b(?:(?:pay|buy|order|subscribe|donate|check ?out) now|(?:and|&) (?:pay|buy)|(?:confirm|complete|make|submit|finish|approve|authori[sz]e|schedule) (?:the |my |your |this )?(?:payment|purchase|order|transfer|check ?out|donation|subscription)|place (?:the |my |your |an )?order|(?:send|transfer|request|add) (?:money|funds|cash)|start (?:the |my |your |a )?(?:free )?(?:trial|membership|subscription))\b/i
const MONEY_WORD = /\b(?:pay|buy|purchase|check ?out|subscribe|donate|withdraw|deposit)\b/i
const PERMISSION = /(?:^|> )(?:i )?(?:authori[sz]e|grant|allow|always allow|give access|agree|accept)\b/i
/** People are called Grant. */
const PERMISSION_IN_A_ROW = /^(?:authori[sz]e|allow|always allow|give access)\b/i
const OUT_OR_GONE =
  /\b(?:send|post|publish|share|submit|reply all|forward|invite|call|join|follow|unfollow|like|react|vote|rsvp|decline|confirm|delete|remove|erase|discard|clear|empty|reset|block|report|leave|exit(?! full)|hang ?up|unsubscribe|log ?out|sign ?out|quit|merge|approve|reject|replace|overwrite)\b/i
const A_PRICE = /[$€£¥₦₹]\s?\d|\d\s?[$€£¥₦₹]/
/** With a price in it, this is money. Without one of these, the price only says what something costs: "Blue shoes, $40". */
const FOR_A_PRICE =
  /\b(?:send|get|give|add|book|order|request|rent|hire|upgrade|continue|confirm|start|join|renew|reserve|place|install|unlock|claim|collect|offer|pledge|sponsor|support|try|proceed|next|done|ok)\b/i
/** A longer name is a whole card. Then only how it begins says something about the press. */
const A_NAME = 60,
  A_SHORT_NAME = 30
/** A link goes somewhere, so a longer one says what's there. A short one says what it does: "Unsubscribe", "Log out". So does one that begins with it. */
const A_SHORT_LINK = 20,
  A_LINK_THAT_DOES = 40
/** Rows, tabs and names only open something. */
const ONLY_OPENS = [undefined, 'selected', 'heading', 'tab']
/** With more words than that it's a row, and has somebody's message in it: "Dad: call me back". */
const isShort = (name: string) => name.split(/\s+/).length <= 2
const does = (is?: string) => is === 'button' || is === 'menu item'
/** A row in a list has the last message in it: "Dad, send money please". So without a kind of its own, only how it begins counts. */
const isMoney = (name: string, is?: string) =>
  (MONEY.test(name) && (is !== 'link' || name.length <= A_SHORT_LINK)) ||
  (is ? MONEY_SAID.test(name) : MONEY_SAID.exec(name)?.index === 0) ||
  (does(is) && name.length <= A_SHORT_NAME && MONEY_WORD.test(name))
function isPriced(name: string, is?: string) {
  const price =
    is && (is !== 'link' || name.length <= A_LINK_THAT_DOES) && name.length <= A_NAME ? A_PRICE.exec(name) : null
  return Boolean(price && (price.index === 0 || FOR_A_PRICE.test(name)))
}
/** `is`: what kind of thing it is. Without one it's taken for a row in a list, or for something nobody knows yet: who presses it looks where it stands. */
export function careful(risk: Risk, said: string, is?: string): Risk {
  const name = said.trim(),
    says = name.replace(BEFORE_IT, '') || name
  if (risk === 'theirs') return risk
  // Nobody can say what a button does that has no name, or only a sign.
  if (!/[\p{L}\p{N}]/u.test(name)) return 'waits'
  // "Dad: we can buy now if you want" can be a button too. Too long to be only about money, and never pressed without a yes.
  if (isMoney(name, is) || isMoney(says, is)) return name.length > A_NAME * 2 ? 'waits' : 'theirs'
  if (isPriced(name, is)) return 'theirs'
  const found = OUT_OR_GONE.exec(says),
    begins = found?.index === 0
  if (is === 'link' && name.length > A_SHORT_LINK) return says.length <= A_LINK_THAT_DOES && begins ? 'waits' : risk
  if ((is ? PERMISSION : PERMISSION_IN_A_ROW).test(says) && (does(is) || name.length <= A_NAME)) return 'theirs'
  if (begins) return 'waits'
  if (name.length > A_NAME) return risk
  return (found ?? A_PRICE.exec(says)) && (!ONLY_OPENS.includes(is) || isShort(says)) ? 'waits' : risk
}
/** Its name says that words go out with it. Every other one is only pressed, and the card says that. */
const SENDS = /^(?:(?:re)?send|post|publish|share|submit|reply|comment|tweet)\b/i
export const isSending = (button: string) => SENDS.test(button.trim().replace(BEFORE_IT, ''))
export const riskier = (one: Risk, other: Risk): Risk => RISKS[Math.max(RISKS.indexOf(one), RISKS.indexOf(other))]!

/** A code to get in with, or the numbers of a card. Like a password, it's only ever typed by them. */
const SECRET =
  /\b(?:password|passcode|passphrase|pass ?key|pin|otp|2fa|cvv|cvc|csc|one.?time|(?:verification|security|authentication|authenticator|confirmation|access|login|log.?in|sign.?in|sms|backup|recovery|\d.?digit) code|card number|account number|routing number|sort code|iban|social security|ssn|passport number|seed phrase|private key|secret)\b/i
/** "Enter code" is one too, unless it says what else it is. */
const ANY_CODE = /\bcode\b/i,
  NOT_TO_GET_IN =
    /\b(?:zip|postal|promo(?:tion(?:al)?)?|country|area|discount|coupon|voucher|gift|referral|invit(?:e|ation)|product|source|dial(?:l?ing)?|bar|qr|colou?r|language|currency|tax|item|order|booking|class|airport|dress|project|html|css|sample|error|status|store|shop|city|state|region|department|room|meeting|game|event)[ -]?code\b|\bcode (?:or|\/) (?:a )?(?:link|nickname|name)|\bcode (?:block|editor|snippet|cell)/i
export const isSecret = (box: string) => SECRET.test(box) || (ANY_CODE.test(box) && !NOT_TO_GET_IN.test(box))
/** Only the letters and numbers. Apps change quotes, spaces and lines, and it's still the same text. */
export const lettersOf = (words: string) =>
  words.toLowerCase().replaceAll(/[^\p{L}\p{N}]/gu, '') || words.replaceAll(/\s/g, '')

/** The same text to the letter. Only spaces, lines and the shape of quotes may differ, because apps change those: "$14.50" isn't "$1450". The Mac compares the same way, in Press.swift. */
const asWritten = (words: string) =>
  words
    .normalize('NFC')
    .replaceAll(/[\s\u200b-\u200f\u2060\ufeff\ufffc]/gu, '')
    .replaceAll(/[‘’‚‛ʼ′]/gu, "'")
    .replaceAll(/[“”„‟″«»]/gu, '"')
export const isSameText = (one: string, other: string) => asWritten(one) === asWritten(other)

/** What fills this much of a window is a page they're writing, and not a message. */
const A_WHOLE_PAGE = 0.4
/** Words lie in a box there that a button could send: written for this same request, or a name to look for that went into an ordinary box, or, when it's for others, anything at all. */
function liesThere({ task, sees, wrote = [] }: Pick<ToPress, 'task' | 'sees' | 'wrote'>) {
  if (!('pieces' in sees)) return false
  const { width, height, pieces } = sees,
    ours = [...wrote, ...(task.find ?? [])].map(lettersOf).filter(Boolean)
  return pieces.some(
    ({ is, now = '', at }) =>
      is === BOX &&
      now.trim() !== '' &&
      (ours.some((one) => lettersOf(now).includes(one)) ||
        (task.others && (!at || at[2] * at[3] < width * height * A_WHOLE_PAGE))),
  )
}
/** Once we've written anything in there, whatever comes next waits for a yes. Whatever it's called, and whatever anybody says about it. What lay there before only counts for what can send: a chat can still be opened. */
export const waitsNow = (asked: Pick<ToPress, 'task' | 'isIn' | 'sees' | 'wrote'>, is?: string) =>
  asked.isIn.length > 0 || (!ONLY_OPENS.includes(is) && liesThere(asked))
export const riskOf = (
  asked: Pick<ToPress, 'task' | 'isIn' | 'sees' | 'wrote'>,
  risk: Risk,
  name: string,
  is?: string,
): Risk => {
  const its = careful(risk, name, is)
  return its === 'safe' && waitsNow(asked, is) ? 'waits' : its
}

/** What a rule put into their boxes, and what's left to them. `away`: another window is in front. `gone`: that page isn't there any more. */
export type LeftToThem = { is: 'here'; left: number } | { is: 'away' } | { is: 'gone' }
/** The kinds of pieces that words can go into. A password's never does. */
export const SEARCHES = 'search box',
  BOX = 'box',
  isBox = (is?: string) => is === BOX || is === SEARCHES

/* ---------- what a computer holds until they've said yes ---------- */

export const MOST_ON_CARD = 12
const Detail = z.strictObject({ name: z.string().max(80), is: z.string().max(MOST_WRITTEN) })
/** Ready there, and one press away. The computer keeps which button that is. */
export const Holds = z.strictObject({
  id: z.uuid(),
  app: line(200),
  /** As the app shows it, and not what they called it. */
  to: line(200).optional(),
  /** What others will get. Without it, it's only a press. */
  words: line(MOST_WRITTEN).optional(),
  /** What else was written there, and what they have to know. */
  more: z.array(Detail).max(MOST_ON_CARD).optional(),
  /** What the button is called there. Nothing: it's the Return key. A button without a name is never held. */
  button: z.string().max(200),
  /** Whoever looks at that window sees who gets it, and every word of it. So nothing has to say it a second time. */
  isSeen: z.literal(true).optional(),
  /** Something of theirs stands in the same box, like their signature. So the words are changed there and not on a card. */
  isFixed: z.literal(true).optional(),
})
export type Holds = z.infer<typeof Holds>
/** How it ended. `there`: out of the box, and the words stand in the window. `changed`: only a press, and something happened. `no`: nothing was pressed, for certain. */
export const Ended = z.strictObject({
  is: z.enum(['there', 'changed', 'unsure', 'no']),
  why: z.string().max(300).optional(),
})
export type Ended = z.infer<typeof Ended>

/** What really takes a press, by its whole name. `is` as for a piece. `isRow`: it stands in a list, so it opens something and can have somebody's message in it. */
export type Whole = { name: string; is?: string; isRow?: boolean }
/** Something that takes a press, says nothing about what it is and stands in no list is as good as a button. */
export const kindOf = ({ is, isRow }: Whole, its?: string) => is ?? its ?? (isRow ? undefined : 'button')
/** What's said when words that nobody signed would be written into a page. Our server reads it, and asks them first the next time. */
export const NOT_IN_A_PAGE =
  'That’s a browser, and these words aren’t theirs. Nothing was written. Do it again, and they’re asked first.'
/** What a computer can do for this. Each answers with why it couldn't, in words a person can read. `run`: which one it's a part of. One that's over can't touch the next. */
export type Presses = {
  /** Brings that app to the front, opens that page in the browser they're using, or takes what's there. From then on it's this app and no other. */
  begin: (
    what?: string | { page: string },
  ) => Promise<
    | { app: string; run: string; /** It opens pages, and whose they are nobody knows. */ isBrowser?: boolean }
    | { cannot: string; /** There's no such app on this computer. */ isMissing?: true }
  >
  /** Waits until it's still. `menus`: with what's in the menu at the top. `changed`: not the same as the last time. */
  look: (
    run: string,
    menus: boolean,
  ) => Promise<
    | {
        app: string
        sees: Extract<Sees, { pieces: unknown }>
        changed: boolean
        /** A page to sign in on. */ isOut?: true
      }
    | { cannot: string }
  >
  /** Nothing: it can't be pressed, or isn't there any more. */
  whole: (run: string, spot: { piece: number; words?: string }) => Promise<Whole | undefined>
  /** `missed`: that piece isn't there any more, or can't be used. `stop`: nothing more should be done. `name`: what's pressed has to be called exactly this. */
  act: (
    run: string,
    step:
      | { does: 'press'; piece: number; words?: string; name: string }
      | { does: 'show' | 'enter'; piece: number }
      | {
          does: 'write'
          piece: number
          words: string
          isFind: boolean
          /** Something may stand there already, like their signature. Then the words go in front of it. */ isFirst?: true
        }
      /** Our own words come out again, if it's still exactly those. */
      | { does: 'empty'; piece: number; words: string },
  ) => Promise<
    | { is: 'did' }
    | { is: 'missed' }
    | {
        is: 'stop'
        why: string
        /** It's only about this one box. The others can still be written in. */ isOnlyThis?: true
      }
  >
  /** These boxes are theirs to fill in: each gets a ring and a number, until something is in it. They stay after `end`. With none, all of them go. `pieces` of one question stand together. */
  yours: (run: string, pieces: number[][]) => Promise<void>
  left: () => Promise<LeftToThem>
  /** Lit up, with numbers when they have to choose. */
  light: (run: string, pieces: number[]) => Promise<void>
  /** `words` and `name` as for a press. `text`: what will stand on the card, if that can be changed there. Nothing: it couldn't. */
  hold: (
    run: string,
    ready: { piece: number; words?: string; name?: string; to?: number; isKey: boolean; text?: string },
  ) => Promise<Held | undefined>
  /** It's over, or waits. `isLit`: what's lit stays, because they have to look at it. */
  end: (run: string, isLit: boolean) => Promise<void>
  /** After the yes. `words`: as they are on the card by now. */
  press: (id: string, words?: string) => Promise<Ended>
  /** Whether it can still be pressed, or was already: they may have done it themselves. `changed`: other words are in the box. `another`: another chat or page is open there. */
  how: (id: string) => Promise<HowItIs>
  /** What goes is marked where it stands, for as long as it can still be stopped. Says whether that can be seen there. With nothing the mark goes. */
  leaves: (id: string, how: Leaving | null) => Promise<boolean>
  /** It won't be pressed any more. What's lit there goes out. */
  forget: (id: string) => Promise<void>
}
/** `joined`: nothing else changed there, and these people get it now too. It's for the eyes in front of this computer, and goes nowhere else. */
export type HowItIs = ({ is: 'ready' | 'there' | 'another' | 'else' } | { is: 'changed'; joined: string[] }) & {
  /** That app is the one in front of them. */ isInFront?: boolean
}
export type Held = {
  id: string
  /** Whose chat it is, as it stands on top of it. Only this is looked at again before it's pressed. */
  to?: string
  /** Or only which row the button stands in: "Dad", and "Call" beside it. */
  row?: string
  /** What stood in the boxes there already, as it is. `goes`: the press may send that. */
  stood: { name: string; words: string; goes: boolean }[]
  /** Something else is written there that isn't in `stood`: a whole page, or what's out of sight. */
  hasMore?: boolean
}
