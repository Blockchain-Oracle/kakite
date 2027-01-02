// What a person has in Kakite. Every kind is saved, found, shared between devices and deleted the same way.
// A piece that needs a new kind adds it to BODIES, with what's inside it.
import { v7 as newId } from 'uuid'
import { z } from 'zod'
import { Language } from '../languages.ts'
import { Every } from './every.ts'
import { KeptTalk } from './talk.ts'
import { MOST_HOW, Tone } from '../ways.ts'
import type { App } from '../apps/app.ts'
import type { Card } from '../cards/card.ts'
import type { MadeFile } from './file.ts'
import type { Job } from './job.ts'

export const MOST_WORDS = 100_000
/** The database can't hold this one. Nobody types it, but pasting can bring it along. */
const NOTHING = '\0'
const plainText = z
  .string()
  .max(MOST_WORDS)
  .refine((words) => !words.includes(NOTHING))
/** A name you sign, or a word. */
export const MOST_NAME = 80
const shortText = z
  .string()
  .trim()
  .max(MOST_NAME)
  .refine((words) => !words.includes(NOTHING))
/** Said in one breath, and still readable from across a counter. */
export const MOST_PHRASE = 300
/** How many ways of misreading one name are remembered. */
export const MOST_READ = 8
/** One sentence that Kakite remembers, and the words of theirs that it's from. */
export const MOST_FACT = 300
/** Dad has an email address and is on WhatsApp too. */
export const MOST_PLACES = 6
export const MOST_ADDRESS = 320
/** What an app calls one of its own. */
const theirs = z.string().min(1).max(300)

/** Where they write to somebody. `times`: how often it really went there. */
const Place = z.strictObject({
  app: shortText.min(1),
  /** The app's own short name, for its picture. */
  key: shortText.min(1).optional(),
  account: shortText.min(1).optional(),
  address: z.string().trim().min(1).max(MOST_ADDRESS).optional(),
  /** What the chat is called there, when there's no address to see. */
  called: shortText.min(1).optional(),
  /** That app's own name for the chat with them, from when something went there. */
  chat: theirs.optional(),
  times: z.int().nonnegative(),
  last: z.iso.datetime(),
})
export type Place = z.infer<typeof Place>
/** Every line can say how it's known. `sent`: something really went to them. `often`: they asked for the same three times. */
const From = z.strictObject({
  at: z.iso.datetime(),
  by: z.enum(['signed', 'typed', 'sent', 'often']),
  said: plainText.max(MOST_FACT).optional(),
  /** The letter or the request it came with, so it's said right there and nowhere else. */
  card: z.uuid().optional(),
  job: z.uuid().optional(),
})
export type From = z.infer<typeof From>

const BODIES = {
  /** Something they signed or typed to keep. `signed` is what they first said, when it was tidied or written out. */
  note: z.strictObject({
    signed: plainText.optional(),
    /** Written in another language: which one, and the English it was made from. */
    language: Language.optional(),
    english: plainText.optional(),
    /** It's a letter for somebody, and this is who. Empty when they didn't say. It waits on Home until it went. */
    to: shortText.optional(),
    /** Kakite offered it and they picked it. So none of it was ever signed. */
    offered: z.literal(true).optional(),
    /** It was sent, copied or typed, by them or for them. */
    went: z.strictObject({ at: z.iso.datetime(), how: z.enum(['given', 'copied', 'typed']) }).optional(),
  }),
  /** A name or a word that has to be spelled this way, and how it was read when it wasn't. */
  word: z.strictObject({ read: z.array(shortText).max(MOST_READ).optional() }),
  /** A text they saved, like their address. Signing its name puts all of it there, letter by letter. */
  text: z.strictObject({ name: shortText.min(1) }),
  /** How to write when they sign this name: "work voice". The words say how. */
  voice: z.strictObject({ name: shortText.min(1) }),
  /** It ends at the same moment on every device. Its words are its name. `left`: it's held, with so much still to go. */
  timer: z.strictObject({ ends: z.iso.datetime(), long: z.int().positive(), left: z.int().positive().optional() }),
  /** A clock time. `zone`: where they set it, so that "seven" stays what they said. Its words are its name. `every`: it comes again, and `at` is the next time. */
  alarm: z.strictObject({ at: z.iso.datetime(), zone: shortText.min(1), every: Every.optional() }),
  /** Something to do, which is what its words say. `done`: then it's over. */
  reminder: z.strictObject({
    at: z.iso.datetime(),
    zone: shortText.min(1),
    every: Every.optional(),
    done: z.literal(true).optional(),
  }),
  /** Something Kakite does for them again and again, which is what its words say. Our server begins it each time, so it comes with every computer of theirs off. */
  routine: z.strictObject({
    at: z.iso.datetime(),
    zone: shortText.min(1),
    every: Every,
    /** What came of it the last time, as a job. */
    ran: z.uuid().optional(),
    /** The last one they've looked at, or put away. */
    seen: z.uuid().optional(),
    /** So many times in a row nothing came of it, before the last one. */
    failed: z.int().positive().optional(),
    paused: z.literal(true).optional(),
  }),
  /** Something they taught it: signing this name does what the words say. */
  trick: z.strictObject({ name: shortText.min(1) }),
  /** A talk or a call whose words they kept. Its words are what it's called, and all that was said is inside. */
  talk: KeptTalk,
  /** What they say often when they're out. `starter`: one that was there from the start, and what became of it. With no words it's thrown out. */
  phrase: z.strictObject({ starter: z.enum(['face', 'write', 'moment']).optional() }),
  /** Somebody of theirs. The words are what they call them: "Dad", "Your landlord", "Kemi Bello". `memory.ts` */
  person: z.strictObject({
    /** What everybody else calls them, when that's something else. */
    name: shortText.min(1).optional(),
    /** The one they use now comes first. */
    at: z.array(Place).max(MOST_PLACES).optional(),
    how: Tone.optional(),
    /** Never brought up, unless they name them. */
    quiet: z.literal(true).optional(),
    /** How this one was before it was learned anew, for as long as that can be taken back. */
    was: z
      .strictObject({
        words: shortText.min(1),
        name: shortText.min(1).optional(),
        at: z.array(Place).max(MOST_PLACES).optional(),
      })
      .optional(),
    from: From,
  }),
  /** A plain sentence that stays true: "You can't eat nuts." */
  fact: z.strictObject({
    /** Somebody else, by what they call them. Without it, it's about themselves. */
    about: shortText.min(1).optional(),
    /** How they like it: "You like short messages." */
    isHow: z.literal(true).optional(),
    /** A newer one about the same takes its place. */
    topic: shortText.min(1).optional(),
    until: z.iso.datetime().optional(),
    quiet: z.literal(true).optional(),
    /** Their health, for example. It never stands where somebody beside them would see it by chance. */
    close: z.literal(true).optional(),
    from: From,
  }),
  /** Somebody waited for an answer, and that's dealt with. Which connected app, which conversation, and the last message in it then. `inbox/done.ts` */
  done: z.strictObject({ at: z.uuid(), thread: theirs, last: theirs }),
  /** They want to know when somebody writes. Its words are what they call them. `kept/lookout.ts` */
  lookout: z.strictObject({
    /** Somebody of theirs. */
    who: z.uuid().optional(),
    /** Or whoever writes from this address, to any mailbox of theirs, or in this chat of one account. */
    whom: z
      .union([
        z.strictObject({ address: z.string().trim().min(3).max(MOST_ADDRESS) }),
        z.strictObject({ at: z.uuid(), chat: theirs }),
      ])
      .optional(),
    /** They named an app, so only in these accounts. */
    only: z.array(z.uuid()).min(1).max(20).optional(),
    /** What was there before then isn't it. */
    since: z.iso.datetime(),
    /** And not only the next time. */
    every: z.literal(true).optional(),
    /** Which connected app, which conversation, which message, and when that was. */
    came: z.strictObject({ at: z.uuid(), thread: theirs, last: theirs, when: z.iso.datetime() }).optional(),
    /** The message they were told about. */
    seen: theirs.optional(),
  }),
} as const

/** "Talk with" two long names "and 4 more". */
const MOST_IN_A_TITLE = 300
/** Names and ways of writing go along with everything they sign, so those can't be long. */
const MOST_OF: Partial<Record<keyof typeof BODIES, number>> = {
  word: MOST_NAME,
  voice: MOST_HOW,
  timer: MOST_NAME,
  alarm: MOST_NAME,
  reminder: MOST_NAME,
  routine: MOST_HOW,
  trick: MOST_HOW,
  talk: MOST_IN_A_TITLE,
  phrase: MOST_PHRASE,
  person: MOST_NAME,
  fact: MOST_FACT,
  lookout: MOST_NAME,
}

/** How a name is compared: "My address!" and "my address" are the same one. */
export const bareName = (name: string) =>
  name
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N} ]/gu, '')
    .replaceAll(/\s+/g, ' ')
    .trim()

export type Kind = keyof typeof BODIES
export type Body<K extends Kind = Kind> = z.infer<(typeof BODIES)[K]>

export const MOST_CHANGES_AT_ONCE = 100
/** How many changes to one thing are remembered. Far more than anybody makes with no internet. */
export const MOST_MARKS = 50

const kinds = Object.keys(BODIES) as [Kind, ...Kind[]]

/** One change, as a device sends it. The device makes the id, so a thing made with no internet keeps its name. */
export const Change = z
  .strictObject({
    id: z.uuid(),
    /** This one change's own name. Sent twice, it still counts once. */
    mark: z.uuid(),
    /** The changes to this thing that were on the screen when this one was made. If the newest isn't among them, it was changed somewhere else meanwhile. */
    saw: z.array(z.uuid()).max(MOST_MARKS),
    kind: z.enum(kinds),
    words: plainText,
    body: z.record(z.string(), z.unknown()),
    madeAt: z.iso.datetime(),
    gone: z.boolean().default(false),
  })
  .superRefine((change, check) => {
    if (change.gone) return
    const inside = BODIES[change.kind].safeParse(change.body)
    if (!inside.success) check.addIssue({ code: 'custom', path: ['body'], message: 'This isn’t what this kind holds' })
    if (change.words.length > (MOST_OF[change.kind] ?? MOST_WORDS))
      check.addIssue({ code: 'custom', path: ['words'], message: 'Too long for this kind' })
  })

/** The same thing, once the server has it. `n` is the change's place in that person's own count. */
export const Thing = z.object({
  id: z.uuid(),
  /** The newest change to it. */
  mark: z.uuid(),
  kind: z.enum(kinds),
  words: z.string(),
  body: z.record(z.string(), z.unknown()),
  madeAt: z.iso.datetime(),
  changedAt: z.iso.datetime(),
  gone: z.boolean(),
  n: z.number().int(),
})

export const Changes = z.strictObject({ changes: z.array(Change).min(1).max(MOST_CHANGES_AT_ONCE) })
export const News = z.object({
  person: z.string(),
  n: z.number().int(),
  more: z.boolean(),
  things: z.array(Thing),
  cards: z.array(z.custom<Card>()),
  jobs: z.array(z.custom<Job>()),
  apps: z.array(z.custom<App>()),
  files: z.array(z.custom<MadeFile>()),
})

export type Change = z.infer<typeof Change>
export type Thing = z.infer<typeof Thing>
export type News = z.infer<typeof News>

/** Names a change, just before it's kept. */
export const changeOf = ({ saw, words, ...what }: Omit<Change, 'mark'>): Change => ({
  ...what,
  words: words.replaceAll(NOTHING, ''),
  mark: newId(),
  saw: saw.slice(-MOST_MARKS),
})
export const newThing = <K extends Kind>(kind: K, words: string, body: Body<K>) =>
  changeOf({ id: newId(), saw: [], kind, words, body, madeAt: new Date().toISOString(), gone: false })
export const newNote = (words: string) => newThing('note', words, {})
/** The same thing again, changed by somebody who can see `before`. */
export const nextOf = (before: Change, to: Partial<Pick<Change, 'words' | 'body' | 'gone'>>) =>
  changeOf({ ...before, ...to, saw: [...before.saw, before.mark] })

/* ---------- what it's called, on a button or in a line ---------- */

export const asWritten = (fact: string) => fact.charAt(0).toUpperCase() + fact.slice(1)
export const withoutEnd = (words: string) => words.trim().replace(/[.!?]+$/, '')
/** Enough to know which one it is. A word is only cut when it's all there is. */
const SHORTLY = 22
export function shortly(words: string) {
  const line = withoutEnd(words).replaceAll(/\s+/g, ' ')
  if (line.length <= SHORTLY) return line
  const end = line.lastIndexOf(' ', SHORTLY)
  return `${line.slice(0, end > 0 ? end : SHORTLY).replace(/[,;:]$/, '')}…`
}
/** Two texts can have the same name. Then it's how they begin. */
export const nameOf = ({ name, words }: { name: string; words: string }, among: { name: string }[]) =>
  among.filter((one) => bareName(one.name) === bareName(name)).length > 1 ? shortly(words) : name
