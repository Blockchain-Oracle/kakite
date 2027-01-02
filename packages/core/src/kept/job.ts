// A job: something they asked for that isn't writing. It has its own name, its own Stop, and says what it's doing until it's done.
import { v7 as newId } from 'uuid'
import { z } from 'zod'
import { Ability } from '../deeds/index.ts'
import type { Detail } from '../cards/card.ts'
import type { HelpId } from '../help/help.ts'
import { WhichLetter } from '../inbox/thread.ts'
import { Holds, MOST_WRITTEN } from '../deeds/pressing.ts'
import { Sees } from '../asking/seeing.ts'
import type { Moved } from '../day/moved.ts'
import type { Since } from './changed-since.ts'
import { bareName, MOST_NAME } from './thing.ts'
import { Puts } from './puts.ts'
import { Sweeps } from '../inbox/heap.ts'
import { Writes } from './writes.ts'

export const MOST_ASKED = 4_000,
  MOST_TOLD = 40_000
export const MOST_DOING = 5
/** A device that hasn't said a word by now is asleep, or closed. */
export const DEVICE_ANSWERS_WITHIN_MS = 25_000

/**
 * `going`: somebody's working on it. `asking`: it waits for an answer. `waits`: it goes on after their yes, or by itself at `wakesAt`.
 * `stuck`: it can't go on by itself, and `says` tells why. `again`: whether "Go on" can help.
 */
export type JobStands = 'going' | 'asking' | 'waits' | 'done' | 'stopped' | 'stuck'
export type StepStands = 'doing' | 'done' | 'no' | 'unsure' | 'waits' | 'undone'

export type Step = {
  id: string
  /** Earlier attempts with the same account, operation and target, confirmed by the server. */
  retries?: string[]
  /** In a few plain words: "Dinner, Saturday at 7". */
  says: string
  stands: StepStands
  /** It only looked. It's shown while it goes on, and not in what was done. */
  looks?: boolean
  app?: string
  /** What that app is called where its logo is. */
  logo?: string
  /** Which of their connected apps it was done in. */
  at?: string
  /** Their label at the time, only when two connections would look alike. */
  account?: string
  /** The thing itself, to open. */
  link?: string
  canUndo?: boolean
  /** Its card, when others will see it. */
  card?: string
  /** They threw that card away. Nothing went wrong there. */
  dropped?: boolean
  /** The files it made. */
  files?: string[]
  /** How many it's making right now. */
  makes?: number
  /** How many of those are there already. */
  made?: number
  /** Something it read tried to give it orders, in these very words. It didn't do it. */
  warns?: string
  /** It looked there for its answer. What that is, in a few words: "Emails from Daniel". */
  source?: string
  /** The day it's on, "2027-01-02", or the moment. */
  when?: string
  /** And the moment it's over. */
  until?: string
  /** It was in their calendar already, and only got another time. */
  moved?: Moved
  /** The timer, alarm or reminder it set. That's one of their things, and there it's changed and taken back. */
  due?: string
}
/** One of a few they can pick from: who wants something, a paper, a time that's free. */
export type Choice = {
  what: string
  who?: string
  when?: string
  app?: string
  account?: string
  /** What that app is called where its logo is. */ logo?: string
  link?: string
  /** Where that link goes, when the app itself didn't give it. */ site?: string
  /** One of their files. */ file?: string
}
export const MOST_ROWS = 5,
  MOST_NEXT = 3
export type Link = { says: string; to: string; /** What the page calls itself. */ name?: string }
/** Something it looked at that isn't a page. */
export type Looked = { says: string; app?: string; account?: string; logo?: string }
/** One thing they said to it, and what it answered. The newest one's answer stands in the job itself. */
export type Exchange = {
  asked: string
  at: string
  says?: string
  links?: Link[]
  looked?: Looked[]
  /** It answered without looking anywhere. */ isUnchecked?: boolean
  rows?: Choice[]
}
/** More than that of one talk isn't kept. The oldest go first. */
export const MOST_TALKED = 100
export const THE_WEB = 'The web'
/** For one device: do this, and say how it went. */
export type Wanted = { device: string; call: string; does: Ability; with: Record<string, unknown> }

export type Job = {
  id: string
  /** This change's place in its owner's own count, like a note's. */
  n: number
  asked: string
  stands: JobStands
  steps: Step[]
  question?: {
    says: string
    choices: string[]
    /** Everything that goes along, when it asks whether it may. */ more?: Detail[]
    /** It's a yes or a no to something that's then done. A signed one is read twice. */ may?: boolean
    /** It's about who gets it, or where: so this stands there, and not their order. `to` is how they call them. */
    for?: { to: string; words: string }
    /** They take it back, and it was changed in its app since. */ since?: Since
  }
  /** The answer, or how it ended. */
  says?: string
  links?: Link[]
  /** What else the answer is from. */
  looked?: Looked[]
  isUnchecked?: boolean
  /** Lines it remembered and used here, by their ids. */
  remembered?: string[]
  /** They don't want this one kept. */
  isUnkept?: boolean
  /** They asked where it's from, so that lies open. */
  opensFrom?: boolean
  /** A file of theirs was in front of them when they asked, and it's about that one: "Make it blue." */
  file?: string
  /** Somebody's letter lay open, and it's about that one. */
  letter?: Pick<WhichLetter, 'at' | 'thread'>
  /** Words they picked for somebody, and the time these ask for. */
  writes?: Pick<Writes, 'words' | 'time'>
  /** What they pressed to have it in their calendar. */
  puts?: Puts
  /** A part of Kakite itself that the answer is about, with its switches. */
  part?: HelpId
  /** Everything they said to it, once that's more than one thing. The last one is what's being answered now. */
  talked?: Exchange[]
  /** So many of its steps were done for what they asked before that. */
  since?: number
  /** What goes with the answer. "The second one" is about these. */
  rows?: Choice[]
  /** How many more there are. */
  others?: number
  /** What they could ask for now, as they'd say it. */
  next?: string[]
  /** An app it needs that they haven't connected, or were signed out of. `id`: that one of theirs. */
  needs?: {
    app: string
    name: string
    id?: string
    /** What would go out there, and to whom. It's theirs already, so it stays in sight. */
    for?: { to: string; words: string }
    /** Nobody can connect it, like WhatsApp. So the words are taken there by hand. */
    byHand?: true
  }
  wants?: Wanted
  /** It goes on by itself then. */
  wakesAt?: string
  /** "Go on" or "Try again" can help. */
  again?: boolean
  /** It got far more than one order should be. It waits where it is, and only goes on when they say so. */
  isBig?: boolean
  madeAt: string
  stoodAt: string
  gone?: boolean
  /** What they said was about that one, so it goes on there. */
  movedTo?: string
}

const id = z.uuid(),
  words = z
    .string()
    .trim()
    .min(1)
    .max(MOST_ASKED)
    .refine((said) => !said.includes('\0'))
/** They stopped the signer before the end. How much of the last answer they'd seen by then, in percent. */
const Seen = z.number().int().min(0).max(100).optional()
// A connected-app example refers to the exact revision that was visible
// when it was pressed. Display names never select an account.
const AppExample = z.strictObject({ id, n: z.number().int().nonnegative() })
export type AppExample = z.infer<typeof AppExample>
export const ToJobs = z.discriminatedUnion('do', [
  z.strictObject({
    do: z.literal('ask'),
    id,
    words,
    example: AppExample.optional(),
    /** The note it began as. */
    note: z.uuid().optional(),
    /** It's wanted again and again, and lies with their things already. This is the first time. */
    routine: z.uuid().optional(),
    /** Which device this is, for as long as it's open, and what it can do. */
    device: z.string().min(1).max(80),
    can: z.array(Ability).max(50),
    zone: z.string().max(80),
    /** What's on their screen, or a picture they gave, when it's about that. Others may have written it. */
    sees: Sees.optional(),
    /** What they selected. */
    selected: z.string().max(MOST_TOLD).optional(),
    /** What Kakite put into a box in front of them a moment ago. "Send it" is about that. */
    typed: z.string().trim().min(1).max(MOST_WRITTEN).optional(),
    /** An answer they picked, that still has to be written there, and who it's to. Kakite wrote it to what somebody else said, so it never stands in `words`. */
    picked: z.string().trim().min(1).max(MOST_WRITTEN).optional(),
    to: z.string().trim().min(1).max(MOST_NAME).optional(),
    /** It was signed, and read once. Something they always allow still doesn't go out on that alone. */
    signed: z.boolean().optional(),
    /** They were looking at this one, so "the other one" can be about it. */
    about: id.optional(),
    /** What a plain rule did for them just before, so "no, the other one" can be about that. */
    did: z
      .strictObject({ asked: z.string().trim().min(1).max(MOST_TOLD), said: z.string().trim().max(MOST_TOLD) })
      .optional(),
    /** They were looking at this file, so "make it blue" is about it. */
    file: id.optional(),
    /** Somebody's letter lay open, and this is their answer to it. Only which one: our server reads it there itself. */
    letter: WhichLetter.optional(),
    /** Exact words they picked for somebody they know. */
    writes: Writes.optional(),
    /** Exactly what goes into their calendar. */
    puts: Puts.optional(),
    /** All of these emails are to be put away. */ sweeps: Sweeps.optional(),
    /** "Don't keep this." */
    unkept: z.literal(true).optional(),
    seen: Seen,
  }),
  /** The answer to its question, or something about what it's doing: "no, the other one". */
  z.strictObject({
    do: z.literal('say'),
    id,
    words,
    signed: z.boolean().optional(),
    seen: Seen,
    /** Its own name. Sent twice because the answer got lost, it's said once. */ as: z.uuid().optional(),
  }),
  z.strictObject({ do: z.literal('stop'), id }),
  /** Takes back one step, or everything that can be. */
  z.strictObject({ do: z.literal('undo'), id, step: z.string().max(100).optional() }),
  z.strictObject({ do: z.literal('go on'), id }),
  z.strictObject({ do: z.literal('drop'), id }),
  /** "Don't keep this", said while it's open. There's no way back: something may be missing in it by then. */
  z.strictObject({ do: z.literal('unkept'), id }),
  /** A device is about to do what's wanted of it. Only the first one may. */
  z.strictObject({ do: z.literal('begin'), id, call: z.string().max(200) }),
  z.strictObject({
    do: z.literal('did'),
    id,
    call: z.string().max(200),
    said: z.string().max(MOST_TOLD),
    worked: z.boolean(),
    undo: z.strictObject({ does: Ability, with: z.record(z.string(), z.unknown()) }).optional(),
    holds: Holds.optional(),
    /** It can't be written there, so nothing was. */ isShut: z.literal(true).optional(),
  }),
])
export type ToJobs = z.infer<typeof ToJobs>

export const newJob = () => newId()
/** Something is happening, or waits for them. */
export const isOpen = ({ stands }: Pick<Job, 'stands'>) =>
  stands === 'going' || stands === 'asking' || stands === 'waits'
export const isWorking = ({ stands }: Pick<Job, 'stands'>) => stands === 'going'
/** What was really changed, and can be shown afterwards. */
export const didOf = ({ steps }: Pick<Job, 'steps'>) => steps.filter(({ looks, stands }) => !looks && stands !== 'no')
/** What didn't work, unless the very same went well when it was tried again. */
export const failedIn = ({ steps }: Pick<Job, 'steps'>) =>
  steps.filter(
    (step, i) =>
      !step.looks &&
      !step.dropped &&
      step.stands === 'no' &&
      !steps
        .slice(i + 1)
        .some(
          (later) =>
            later.stands === 'done' &&
            !later.looks &&
            !later.dropped &&
            later.at === step.at &&
            later.app === step.app &&
            later.logo === step.logo &&
            (step.at || step.app ? later.retries?.includes(step.id) : bareName(later.says) === bareName(step.says)),
        ),
  )
/** What became of all of it, with no word about it from whoever did it. Nothing when it changed nothing. */
export function becameOf(job: Pick<Job, 'steps'>): string | undefined {
  const did = didOf(job),
    bad = failedIn(job).length,
    all = did.length + bad,
    unsure = did.filter(({ stands }) => stands === 'unsure').length
  if (!all) return job.steps.some(({ dropped }) => dropped) ? 'You threw it away' : undefined
  if (did.some(({ stands }) => stands === 'doing')) return 'Doing it now'
  if (did.some(({ stands }) => stands === 'waits')) return 'Still waiting'
  if (!bad && !unsure)
    return did.every(({ stands }) => stands === 'undone')
      ? 'Taken back'
      : all > 1
        ? all === 2
          ? 'Both are done'
          : `All ${all} are done`
        : 'It’s done'
  if (all === 1) return bad ? 'It didn’t work' : 'I’m not sure it worked'
  return [
    bad && (bad === all ? 'None of it worked' : `${bad} of ${all} didn’t work`),
    unsure && `I’m not sure about ${unsure === all ? 'any of it' : `${unsure} of ${all}`}`,
  ]
    .filter(Boolean)
    .join('. ')
}
/** What's being answered right now. The first thing they asked stays its name. */
export const askedNow = ({ asked, talked }: Pick<Job, 'asked' | 'talked'>) => talked?.at(-1)?.asked ?? asked
/** What was done for the newest question, without everything before it. */
export const newestOf = ({ steps, since = 0 }: Pick<Job, 'steps' | 'since'>) => steps.slice(since)

// A file or receipt can stand alone only when it covers the entire request.
// Retain conversation history, additional answers, problems and Undo targets.
export function represented(job: Job, files: Set<string>, sent: Map<string, string | undefined>) {
  if (
    job.stands !== 'done' ||
    job.talked?.length ||
    job.since ||
    job.next?.length ||
    job.rows?.length ||
    job.links?.length ||
    job.looked?.length
  )
    return false
  if (job.part || job.needs || job.wants || job.question || job.isUnchecked || job.opensFrom) return false
  const steps = newestOf(job)
  if (job.says && job.says !== becameOf(job) && !(steps.length === 1 && steps[0]?.says === job.says)) return false
  return (
    steps.length > 0 &&
    steps.every(
      (step) =>
        step.stands === 'done' &&
        !step.canUndo &&
        !step.warns &&
        !step.looks &&
        (step.card
          ? !step.files?.length && sent.get(step.card) === job.id
          : step.files?.length && step.files.every((file) => files.has(file))),
    )
  )
}

export const saidBefore = ({ talked }: Pick<Job, 'talked'>): Exchange[] => talked?.slice(0, -1) ?? []
/** A bare “Undo” refers only to the latest question. If it has several
 * targets, the user chooses the step, even when the steps share a name. */
export const undoTargets = (job: Pick<Job, 'steps' | 'since'>) =>
  newestOf(job).filter((step) => step.canUndo && step.stands === 'done')
export const canUndo = (job: Pick<Job, 'steps'>) =>
  job.steps.some(({ canUndo: can, stands }) => can && stands === 'done')

const A_YES = ['yes', 'yes please', 'ok', 'okay', 'sure', 'do it', 'go ahead']
/** `yes`: what its own button says. Anything else is a no, or something else they want. */
export const saysYes = (said: string, yes = 'Yes') => [bareName(yes), ...A_YES].includes(bareName(said))

/* ---------- said to what's in front of them. Exact words only, so nothing they mean for somebody else is taken for an order ---------- */

const STOP =
  /^(?:(?:no|please|ok|okay) )*(?:stop|stop it|stop that|cancel|cancel it|cancel that|never ?mind|forget it)(?: (?:now|please))*$/
const UNDO =
  /^(?:(?:no|please|ok|okay) )*(?:undo|undo it|undo that|undo this|put it back|put that back|take it back|take that back|go back)(?: (?:now|please))*$/
/** Asked about an answer. In other words it goes to the one who answered. */
const FROM =
  /^(?:(?:and|but|ok|okay|wait) )*(?:how do you know(?: (?:that|this|it))?|how did you know(?: (?:that|this|it))?|where (?:is|was|did) (?:that|this|it|you) (?:from|(?:find|get|read|see|come|hear)(?: (?:that|this|it|from|that from|this from|it from))?)|who (?:says|said) (?:that|this|so)|says who|show (?:me )?(?:the |your )?sources?|what is your source|whats your source)$/
export const asksWhere = (said: string) => FROM.test(bare(said))
const bare = (said: string) =>
  said
    .toLowerCase()
    .replaceAll(/[’']/g, '')
    .replaceAll(/[^\p{L}\p{N} ]/gu, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim()
export function saidToJob(said: string): 'stop' | 'undo' | undefined {
  const one = bare(said)
  return STOP.test(one) ? 'stop' : UNDO.test(one) ? 'undo' : undefined
}

/* ---------- where an answer is from ---------- */

/** `isBefore`: nothing was looked up for this one, so it's what the answer before it was from. With nothing in it, it was never looked up. */
export type From = { links: Link[]; looked: Looked[]; isBefore?: boolean }
const holds = ({ links = [], looked = [] }: Pick<Exchange, 'links' | 'looked'>) => links.length + looked.length > 0
const fromIn = ({ links = [], looked = [] }: Pick<Exchange, 'links' | 'looked'>): From => ({
  links,
  looked: links.length ? looked.filter(({ says }) => says !== THE_WEB) : looked,
})
/** Nothing when there's no answer yet, or when it's no answer but something that was done. */
export function fromOf(
  it: Pick<Exchange, 'says' | 'links' | 'looked' | 'isUnchecked'> & Pick<Job, 'opensFrom'>,
  before: Exchange[] = [],
): From | undefined {
  if (!it.says) return undefined
  if (holds(it)) return fromIn(it)
  if (!it.isUnchecked && !it.opensFrom) return undefined
  const last = before.findLast(holds)
  return last ? { ...fromIn(last), isBefore: true } : { links: [], looked: [] }
}
/** A number or a name in it is worth checking. "You're welcome" isn't. This only decides if it's said without being asked. */
export const soundsLikeAFact = (says: string) =>
  /\d/.test(says) || /(?<=[\p{L}\p{N},;:] )["“(]?(?!I\b)\p{Lu}/u.test(says)
/** "Can dogs eat grapes?" has no number in it, and "yes" is a dangerous answer. Only how somebody is isn't looked up anywhere. */
export const isQuestion = (asked: string) => {
  const one = bare(asked)
  return (
    (/\?\s*$/.test(asked) ||
      /^(?:(?:and|but|so|ok|okay|please|hey|hi) )*(?:what|whats|who|whos|whose|which|when|where|wheres|why|how|is|are|was|were|am|do|does|did|can|could|should|will|would|has|have|tell me)\b/.test(
        one,
      )) &&
    !/^(?:(?:hey|hi|hello) )*(?:how are you|how is it going|hows it going|whats up|who are you|can you help(?: me)?)\b/.test(
      one,
    )
  )
}
/** One source list for the spoken, signed and visual answers. A page or
 * a sentence containing an app name never becomes an app reference. */
type SourceName = { words: string; app?: string; logo?: string; account?: string }
export function sourcesIn({ links, looked }: From): SourceName[] {
  const sources = new Map<string, SourceName>()
  for (const { says } of links) sources.set(says, { words: says })
  for (const { says, app, logo, account } of looked) {
    const label = app
      ? `your ${app}${account ? ' (' + account + ')' : ''}`
      : says.replace(/^\p{Lu}(?!\p{Lu})/u, (first) => first.toLowerCase())
    const prior = sources.get(label)
    if (prior && (prior.logo !== logo || prior.app !== app || prior.account !== account))
      sources.set(label, { words: label })
    else if (!prior)
      sources.set(label, {
        words: label,
        ...(app && { app }),
        ...(app && logo && { logo }),
        ...(app && account && { account }),
      })
  }
  return [...sources.values()]
}
/** A saved row is only attributed to a source in its own answer. */
export const originOf = (row: Choice, sources: Looked[] | undefined) =>
  row.app
    ? sources?.find(
        (item) =>
          item.logo === row.logo && item.account === row.account && item.app?.toLowerCase() === row.app?.toLowerCase(),
      )
    : undefined
export const placesIn = (from: From) => sourcesIn(from).map((source) => source.words)
const together = (all: string[]) =>
  all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : (all[0] ?? '')
/** To be signed, and read. */
export function saysFrom(from: From): string {
  if (!from.links.length && !from.looked.length)
    return 'I didn’t look it up. It’s from what I learned before, so check it if it matters.'
  const pages = placesIn({ ...from, looked: [] }),
    others = placesIn({ ...from, links: [] }),
    read = pages.length ? `I read it on ${together(pages)}` : ''
  return `${from.isBefore ? 'I didn’t look again. Before, ' : ''}${[read, others.length && `${read ? 'and ' : ''}I looked at ${together(others)}`].filter(Boolean).join(', ')}.`
}
