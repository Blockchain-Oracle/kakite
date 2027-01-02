// A form in the window in front of them: which boxes Kakite can fill in, which ones are theirs, and the button at the end. Only a rule decides it, and the same window always gives the same answer.
import type { Piece } from '../asking/seeing.ts'
import { BOX, careful, isSecret } from '../deeds/pressing.ts'
import { wordsFor as numberFor } from '../number-words.ts'
import { isNeeded, isOnceMore, isOptional, kindOf, nameOf, type Kind } from './labels.ts'
import { valuesOf, wordsFor, type Known } from './known.ts'

type Field = {
  /** More than one: the answers to one question, and any of them will do. */ pieces: number[]
  label: string
  kind?: Kind | undefined
  /** What it holds can't be written by anybody but them. */ isTheirs?: true
  isEmpty: boolean
  isNeeded: boolean
  isOptional: boolean
}
export type Form = {
  /** "Get a library card" */ title?: string
  fields: Field[]
  /** The one that sends it. */ button?: { piece: number; name: string }
}
/** So many empty boxes, and it's a form they'd be glad not to type into (`proactive.md`). */
export const MOST_BY_HAND = 3

const CHECK = 'checkbox',
  OPTION = 'option',
  CHOICE = 'choice',
  PASSWORD = 'password box'
/** A tick that's a promise of theirs. Nobody else may make it, and without it nothing goes. */
const A_PROMISE =
    /\b(?:agree|accept|read|understand|consent|confirm|certify|declare|terms|conditions|rules|policy|over 1\d|1\d or (?:over|older)|years old|robot|human)\b/i,
  /** "Yes, send me news" */
  AN_OFFER =
    /\b(?:news|newsletters?|offers|marketing|promotions?|updates|coupons|deals|emails? about|hear from|remember me|keep me|save (?:this|my))\b/i,
  /** Nothing is chosen yet. */
  NOT_CHOSEN =
    /^(?:\W*|(?:please )?(?:select|choose|pick)\b.*|-.*-|none|(?:bitte )?(?:wählen|auswählen)\b.*|month|day|year|[dmy]{2,4})$/i
/** Above these boxes it says that they're about somebody else. */
const SOMEBODY_ELSE =
    /\b(?:emergency|next of kin|partner|spouse|husband|wife|child(?:ren)?|guardian|parent|recipient|referees?|references?|doctor|gp|beneficiary|contact person|sender|friend|guests?|second (?:person|applicant|traveller|passenger)|(?:passenger|traveller|applicant) [2-9]|gift|(?:credit|debit|payment|bank) card|card(?:holder)? details)\b/i,
  /** And this whole window is. */
  ABOUT_ANOTHER =
    /\b(?:(?:new|add|edit|create|invite)(?: an?| the)? (?:contact|person|people|guest|user|member|customer|client|patient|employee|lead|recipient|friend|event)s?|contacts)\b/i,
  /** They don't send a form, wherever they stand. */
  NOT_THE_END =
    /^(?:cancel|back|previous|close|reset|clear|help|upload|browse|choose|select|add|remove|delete|edit|change|show|hide|sign in|log in|continue with|sign (?:in|up) with|use |save (?:draft|for later)|(?:more )?info|search|menu|\W*$)/i
const LONGEST_TITLE = 80,
  LONGEST_BUTTON = 60

const isAField = (is?: string) => is === BOX || is === CHECK || is === OPTION || is === CHOICE || is === PASSWORD

export function formIn({ pieces, title }: { pieces: readonly Piece[]; title?: string | undefined }): Form | undefined {
  const first = pieces.findIndex(({ is }) => isAField(is)),
    headings = pieces.slice(0, Math.max(first, 0)).filter(({ is, words }) => is === 'heading' && words.trim()),
    called = headings.at(-1)?.words.trim() ?? title?.trim()
  if (first === -1 || ABOUT_ANOTHER.test(called ?? '') || ABOUT_ANOTHER.test(title ?? '')) return undefined
  const fields: Field[] = []
  let isElse = SOMEBODY_ELSE.test(called ?? '')
  for (const [piece, { is, words, now = '' }] of pieces.entries()) {
    if (piece > first && is === 'heading') isElse = SOMEBODY_ELSE.test(words)
    if (!isAField(is)) continue
    const label = words.trim(),
      last = fields.at(-1)
    // "Small", "Medium" and "Large" are one question.
    if (is === OPTION && pieces[piece - 1]?.is === OPTION && last) {
      last.pieces.push(piece)
      last.isEmpty &&= now !== 'on'
      continue
    }
    const isTheirs = is !== BOX || isElse || isSecret(label),
      kind = isTheirs ? undefined : kindOf(label),
      needed = isNeeded(label),
      isATick = is === CHECK
    fields.push({
      pieces: [piece],
      label,
      kind,
      ...(isTheirs && { isTheirs: true as const }),
      isEmpty: isATick || is === OPTION ? now !== 'on' : is === CHOICE ? NOT_CHOSEN.test(now.trim()) : !now.trim(),
      isNeeded: needed || (isATick && A_PROMISE.test(label) && !AN_OFFER.test(label)),
      isOptional: isATick ? !needed && (!A_PROMISE.test(label) || AN_OFFER.test(label)) : !label || isOptional(label),
    })
  }
  // The newsletter at the foot of a page has a box for an email too. What's written twice on purpose says so.
  const had = new Set<Kind>()
  for (const one of fields) {
    if (!one.kind || isOnceMore(one.label)) continue
    if (had.has(one.kind)) {
      one.isTheirs = true
      one.isOptional = true
      one.kind = undefined
    } else had.add(one.kind)
  }
  const end = Math.max(...fields.filter((one) => !one.isTheirs || one.isNeeded).flatMap((one) => one.pieces), first),
    button = pieces.findIndex(
      ({ is, words }, i) =>
        i > end && is === 'button' && words.trim().length <= LONGEST_BUTTON && !NOT_THE_END.test(words.trim()),
    )
  return {
    ...(called && called.length <= LONGEST_TITLE && { title: called }),
    fields,
    ...(button !== -1 && { button: { piece: button, name: pieces[button]!.words.trim() } }),
  }
}

/** One to offer: many empty boxes, and at least their name or email belongs in one of them. Never where a card or a password is asked for. */
export const isToOffer = ({ fields }: Form) =>
  fields.filter((one) => one.isEmpty && one.pieces.length === 1).length > MOST_BY_HAND &&
  fields.some((one) => one.isEmpty && one.kind && ['name', 'given', 'family', 'email'].includes(one.kind)) &&
  !fields.some((one) => isSecret(one.label))

export type Plan = {
  fills: { piece: number; words: string }[]
  /** What only they know, or may say. */ yours: number[][]
}
/** What's in a box already stays as it is, whoever wrote it. */
export function planOf({ fields }: Form, known: Known): Plan {
  const values = valuesOf(known),
    kinds = new Set(fields.flatMap(({ kind }) => kind ?? [])),
    saysNeeded = fields.some((one) => isNeeded(one.label)),
    fills: Plan['fills'] = [],
    yours: Plan['yours'] = []
  for (const one of fields) {
    if (!one.isEmpty) continue
    const words = one.isTheirs
      ? undefined
      : one.kind
        ? wordsFor(one.kind, one.label, kinds, values)
        : values.named.get(nameOf(one.label))
    if (words && fits(words, one.label, one.kind)) fills.push({ piece: one.pieces[0]!, words })
    // Where the form marks what it needs, only that is asked of them.
    else if (!one.isOptional && (!saysNeeded || one.isNeeded)) yours.push(one.pieces)
  }
  return { fills, yours }
}
/** "DD/MM/YYYY" beside a birthday: only when it's written like that already, and the day can't be taken for the month. */
function fits(words: string, label: string, kind?: Kind) {
  const how = /\b([dmy]{1,4})([/.-])([dmy]{1,4})\2([dmy]{2,4})\b/i.exec(label)
  if (kind !== 'birthday' || !how) return true
  const [, one, apart, two, three] = how,
    its = words.trim().split(apart!),
    parts = [one, two, three],
    day = parts.findIndex((part) => part?.toLowerCase().startsWith('d'))
  return (
    its.length === 3 &&
    its.every((part, i) => /^\d+$/.test(part) && part.length === parts[i]?.length) &&
    Number(its[day]) > 12
  )
}

const big = (words: string) => words[0]!.toUpperCase() + words.slice(1)
export const saysYours = (left: number) => (left === 1 ? 'One is yours.' : `${big(numberFor(left))} are yours.`)
/** Money, a password or a permission: that press is never Kakite's. */
export const mayPress = (button: string) => careful('safe', button, 'button') !== 'theirs'

const isShort = ({ is, words }: Piece) =>
  (is === undefined || is === 'heading') && words.trim().length > 1 && words.length <= LONGEST_TITLE
/** What stands there now and didn't before, when it's one thing said in a few words: “On its way.” */
export function newIn(before: readonly Piece[], after: readonly Piece[]): string | undefined {
  const had = new Set(before.map(({ words }) => words.trim())),
    fresh = after.filter((one) => isShort(one) && !had.has(one.words.trim())),
    [first] = fresh.filter(({ is }) => is === 'heading').concat(fresh)
  return first?.words.trim()
}
