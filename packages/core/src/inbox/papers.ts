// What's attached to what somebody wrote: a letter about the rent, two photos. Which of them are meant, what stands beside one, and which sentence asks for it.
import { z } from 'zod'
import { fileNameOf, isAnyPicture, saidWhich, whatIs, type MadeFile } from '../kept/file.ts'
import { bareName } from '../kept/thing.ts'
import { listed } from '../listed.ts'
import { wordsFor } from '../number-words.ts'
import { bareOrder } from '../sentence/bare.ts'
import type { Who } from './thread.ts'

export const PAPER_KINDS = ['any', 'pdf', 'picture'] as const
export type PaperKind = (typeof PAPER_KINDS)[number]
const MOST_ADDRESSES = 20,
  MOST_NAME = 300,
  /** Gmail's own name for one is 400 letters long, and another one each time. */ MOST_ID = 2_000
const at = z.uuid(),
  theirs = z.string().min(1).max(MOST_NAME)
/** Whoever wrote it: somebody in their list, or whoever Gmail knows by that name. */
export const FromWhom = z.union([
  z.strictObject({ name: z.string().trim().min(1).max(80) }),
  z.strictObject({ addresses: z.array(z.email()).min(1).max(MOST_ADDRESSES) }),
])
export type FromWhom = z.infer<typeof FromWhom>
/** In one of their mailboxes: the newest email from them that has something with it. Or the one that lies open. */
export const ToPapers = z.strictObject({
  do: z.literal('papers'),
  at,
  kind: z.enum(PAPER_KINDS),
  of: z.union([FromWhom, z.strictObject({ thread: theirs })]),
})
export type ToPapers = z.infer<typeof ToPapers>
/** One of them comes here, and is a file of theirs for a day. `asked`: what they said for it. */
export const ToPaper = z.strictObject({
  do: z.literal('paper'),
  at,
  message: theirs,
  /** Where in that email it lies. It's the same each time. */ part: z.string().regex(/^\d{1,4}(?:\.\d{1,4}){0,9}$/),
  id: z.string().min(1).max(MOST_ID),
  /** With what kind it is, like “Rent.pdf”. A letter from Word looks like any other zip from inside. */ name: theirs,
  asked: z.string().max(2_000),
})
export type ToPaper = z.infer<typeof ToPaper>

export type Paper = Pick<ToPaper, 'message' | 'part' | 'id'> & Pick<MadeFile, 'name' | 'kind' | 'size'>
/** All that came with one email. */
export type Papers = {
  /** Which of their connected apps, by our own id for it. */ at: string
  by: Who
  when: string
  /** Where that email opens. */ link?: string
  all: Paper[]
}

/* ---------- what stands there ---------- */

const small = (words: string) => words.charAt(0).toLowerCase() + words.slice(1),
  big = (words: string) => words.charAt(0).toUpperCase() + words.slice(1)
/** "From Tola, two pages." */
export const saysPaper = (by: string, { kind, pages }: Pick<MadeFile, 'kind' | 'pages'>) =>
  `From ${by}, ${pages ? `${wordsFor(pages)} ${pages === 1 ? 'page' : 'pages'}` : small(whatIs(kind))}.`
const howMany = (all: readonly Pick<Paper, 'kind'>[]) =>
  `${big(wordsFor(all.length))} ${all.every(({ kind }) => isAnyPicture(kind)) ? 'pictures' : 'files'}`
/** "Two pictures from Tola" */
export const saysPapers = (by: string, all: readonly Pick<Paper, 'kind'>[]) => `${howMany(all)} from ${by}`
/** What's on the button under an open letter. One is called by its name, and several are counted. */
export const saysAttached = (files: readonly Pick<Paper, 'name' | 'kind'>[]) =>
  files.length > 1 ? howMany(files) : files[0] && fileNameOf(files[0])
const NONE: Record<PaperKind, string> = { any: 'nothing attached', pdf: 'no PDF', picture: 'no pictures' }
/** Without a name it's the email that lies open. */
export const saysNoPaper = (kind: PaperKind, by: string | undefined, where: readonly string[]) =>
  by === undefined
    ? { says: kind === 'any' ? 'Nothing’s attached to it.' : `There’s ${NONE[kind]} in it.` }
    : { says: `I found ${NONE[kind]} from ${by}.`, small: `I looked in your ${listed(where)}.` }
/** For whoever thinks, when they ask about something that lies there. */
export const tellsPapers = (title: string, all: readonly Pick<Paper, 'name' | 'kind'>[]) =>
  `Showed them what was attached: ${title}. ${all.map(fileNameOf).join(', ')}. They see them in front of them and haven’t opened one.`

/** With several in front of them: "The second one", "The rent". */
export function paperCalled(said: string, names: readonly string[]): number | undefined {
  const place = saidWhich(said, names.length)
  if (place !== undefined) return place - 1
  const bare = bareName(said).replace(/^(?:(?:open|show me|take) )?(?:the )?/, ''),
    found = names.flatMap((name, i) => (bare && bareName(name) === bare ? [i] : []))
  return found.length === 1 ? found[0] : undefined
}

/* ---------- with the email open ---------- */

const PICTURES = 'photos?|pictures?|images?|pics?',
  FILES = `attachments?|files?|papers?|documents?|pdfs?|${PICTURES}`,
  HERE = '(?: (?:to|in|with) (?:it|this|that|(?:the|this|that|his|her|their) (?:e?mail|message|letter)))?',
  THEY = '(?:he|she|they)',
  SHOW = '(?:(?:show|give|get) me|open|see|let me see|i want to see|can i see)',
  ASKS = [
    `(?:whats|what is) attached${HERE}`,
    `what (?:did |has |have )?${THEY} attach(?:ed)?${HERE}`,
    `(?:did|has|have) ${THEY} attach(?:ed)? (?:anything|something|a file)${HERE}`,
    `(?:is|was) (?:anything|something|there anything|there something) attached${HERE}`,
    `${SHOW} (?:the|that|this|those|these|his|her|their) (?<what>${FILES})(?: ${THEY} (?:attached|sent)(?: me)?)?${HERE}`,
    `(?:whats|what is) in (?:the|that|this|those|these|his|her|their) (?<what>${FILES})`,
    `${SHOW} what ${THEY} attached${HERE}`,
  ].map((one) => new RegExp(`^${one}$`)),
  IS_PICTURE = new RegExp(`^(?:${PICTURES})$`)
/** What somebody wrote lies open, and they ask for what came with it. */
export function asksAttached(said: string): PaperKind | undefined {
  const bare = bareOrder(said),
    got = ASKS.map((one) => one.exec(bare)).find(Boolean)
  if (!got) return undefined
  const what = got.groups?.what ?? ''
  return IS_PICTURE.test(what) ? 'picture' : what.startsWith('pdf') ? 'pdf' : 'any'
}
