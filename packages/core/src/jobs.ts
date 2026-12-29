// A job: something they asked for that isn't writing. It has its own name, its own Stop, and says what it's doing until it's done.
import { v7 as newId } from 'uuid'
import { z } from 'zod'
import { Ability } from './abilities.ts'
import type { Detail } from './cards.ts'
import { Holds, MOST_WRITTEN } from './pressing.ts'
import { Sees } from './seeing.ts'
import { bareName, MOST_NAME } from './things.ts'

export const MOST_ASKED = 4_000, MOST_TOLD = 40_000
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
  /** Something it read tried to give it orders, in these very words. It didn't do it. */
  warns?: string
}
/** One of a few they can pick from: who wants something, a paper, a time that's free. */
export type Choice = { what: string; who?: string; when?: string; app?: string; /** What that app is called where its logo is. */ logo?: string; link?: string; /** Where that link goes, when the app itself didn't give it. */ site?: string; /** One of their files. */ file?: string }
export const MOST_ROWS = 5, MOST_NEXT = 3
export type Link = { says: string; to: string }
/** For one device: do this, and say how it went. */
export type Wanted = { device: string; call: string; does: Ability; with: Record<string, unknown> }

export type Job = {
  id: string
  /** This change's place in its owner's own count, like a note's. */
  n: number
  asked: string
  stands: JobStands
  steps: Step[]
  question?: { says: string; choices: string[]; /** Everything that goes along, when it asks whether it may. */ more?: Detail[]; /** It's a yes or a no to something that's then done. A signed one is read twice. */ may?: boolean }
  /** The answer, or how it ended. */
  says?: string
  links?: Link[]
  /** What goes with the answer. "The second one" is about these. */
  rows?: Choice[]
  /** How many more there are. */
  others?: number
  /** What they could ask for now, as they'd say it. */
  next?: string[]
  /** An app it needs that they haven't connected, or were signed out of. `id`: that one of theirs. */
  needs?: { app: string; name: string; id?: string }
  wants?: Wanted
  /** It goes on by itself then. */
  wakesAt?: string
  /** "Go on" or "Try again" can help. */
  again?: boolean
  madeAt: string
  stoodAt: string
  gone?: boolean
  /** What they said was about that one, so it goes on there. */
  movedTo?: string
}

const id = z.uuid(), words = z.string().trim().min(1).max(MOST_ASKED).refine((said) => !said.includes('\0'))
export const ToJobs = z.discriminatedUnion('do', [
  z.strictObject({
    do: z.literal('ask'), id, words,
    /** Which device this is, for as long as it's open, and what it can do. */
    device: z.string().min(1).max(80), can: z.array(Ability).max(50),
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
    /** They were looking at this file, so "make it blue" is about it. */
    file: id.optional(),
  }),
  /** The answer to its question, or something about what it's doing: "no, the other one". */
  z.strictObject({ do: z.literal('say'), id, words, signed: z.boolean().optional() }),
  z.strictObject({ do: z.literal('stop'), id }),
  /** Takes back one step, or everything that can be. */
  z.strictObject({ do: z.literal('undo'), id, step: z.string().max(100).optional() }),
  z.strictObject({ do: z.literal('go on'), id }),
  z.strictObject({ do: z.literal('drop'), id }),
  /** A device is about to do what's wanted of it. Only the first one may. */
  z.strictObject({ do: z.literal('begin'), id, call: z.string().max(200) }),
  z.strictObject({ do: z.literal('did'), id, call: z.string().max(200), said: z.string().max(MOST_TOLD), worked: z.boolean(), undo: z.strictObject({ does: Ability, with: z.record(z.string(), z.unknown()) }).optional(), holds: Holds.optional() }),
])
export type ToJobs = z.infer<typeof ToJobs>

export const newJob = () => newId()
/** Something is happening, or waits for them. */
export const isOpen = ({ stands }: Pick<Job, 'stands'>) => stands === 'going' || stands === 'asking' || stands === 'waits'
export const isWorking = ({ stands }: Pick<Job, 'stands'>) => stands === 'going'
/** What was really changed, and can be shown afterwards. */
export const didOf = ({ steps }: Pick<Job, 'steps'>) => steps.filter(({ looks, stands }) => !looks && stands !== 'no')
/** What didn't work, unless the very same went well when it was tried again. */
export const failedIn = ({ steps }: Pick<Job, 'steps'>) => steps.filter((step, i) => !step.looks && !step.dropped && step.stands === 'no' && !steps.slice(i + 1).some((later) => later.stands !== 'no' && later.app === step.app && bareName(later.says) === bareName(step.says)))
/** What became of all of it, with no word about it from whoever did it. Nothing when it changed nothing. */
export function becameOf(job: Pick<Job, 'steps'>): string | undefined {
  const did = didOf(job), bad = failedIn(job).length, all = did.length + bad, unsure = did.filter(({ stands }) => stands === 'unsure').length
  if (!all) return job.steps.some(({ dropped }) => dropped) ? 'You threw it away' : undefined
  if (did.some(({ stands }) => stands === 'doing')) return 'Doing it now'
  if (!bad && !unsure) return did.every(({ stands }) => stands === 'undone') ? 'Taken back' : all > 1 ? (all === 2 ? 'Both are done' : `All ${all} are done`) : 'It’s done'
  if (all === 1) return bad ? 'It didn’t work' : 'I’m not sure it worked'
  return [bad && (bad === all ? 'None of it worked' : `${bad} of ${all} didn’t work`), unsure && `I’m not sure about ${unsure === all ? 'any of it' : `${unsure} of ${all}`}`].filter(Boolean).join('. ')
}
export const canUndo = (job: Pick<Job, 'steps'>) => job.steps.some(({ canUndo: can, stands }) => can && stands === 'done')

const A_YES = ['yes', 'yes please', 'ok', 'okay', 'sure', 'do it', 'go ahead']
/** `yes`: what its own button says. Anything else is a no, or something else they want. */
export const saysYes = (said: string, yes = 'Yes') => [bareName(yes), ...A_YES].includes(bareName(said))

/* ---------- said to what's in front of them. Exact words only, so nothing they mean for somebody else is taken for an order ---------- */

const STOP = /^(?:(?:no|please|ok|okay) )*(?:stop|stop it|stop that|cancel|cancel it|cancel that|never ?mind|forget it)(?: (?:now|please))*$/
const UNDO = /^(?:(?:no|please|ok|okay) )*(?:undo|undo it|undo that|undo this|put it back|put that back|take it back|take that back|go back)(?: (?:now|please))*$/
const bare = (said: string) => said.toLowerCase().replaceAll(/[’']/g, '').replaceAll(/[^\p{L}\p{N} ]/gu, ' ').replaceAll(/\s+/g, ' ').trim()
export function saidToJob(said: string): 'stop' | 'undo' | undefined {
  const one = bare(said)
  return STOP.test(one) ? 'stop' : UNDO.test(one) ? 'undo' : undefined
}
