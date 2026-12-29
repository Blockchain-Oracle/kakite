// A job: something they asked for that isn't writing. It has its own name, its own Stop, and says what it's doing until it's done.
import { v7 as newId } from 'uuid'
import { z } from 'zod'
import { Ability } from './abilities.ts'
import { Sees } from './seeing.ts'

export const MOST_ASKED = 4_000, MOST_TOLD = 40_000
export const MOST_DOING = 5
/** A device that hasn't said a word by now is asleep, or closed. */
export const DEVICE_ANSWERS_WITHIN_MS = 25_000

/**
 * `going`: somebody's working on it. `asking`: it waits for an answer. `waits`: it goes on after their yes.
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
  logo?: string
  /** The thing itself, to open. */
  link?: string
  canUndo?: boolean
  /** Its card, when others will see it. */
  card?: string
}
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
  question?: { says: string; choices: string[] }
  /** The answer, or how it ended. */
  says?: string
  links?: Link[]
  /** An app it needs that they haven't connected. */
  needs?: { app: string; name: string; logo?: string }
  wants?: Wanted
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
    /** They were looking at this one, so "the other one" can be about it. */
    about: id.optional(),
  }),
  /** The answer to its question, or something about what it's doing: "no, the other one". */
  z.strictObject({ do: z.literal('say'), id, words }),
  z.strictObject({ do: z.literal('stop'), id }),
  /** Takes back one step, or everything that can be. */
  z.strictObject({ do: z.literal('undo'), id, step: z.string().max(100).optional() }),
  z.strictObject({ do: z.literal('go on'), id }),
  z.strictObject({ do: z.literal('drop'), id }),
  /** A device is about to do what's wanted of it. Only the first one may. */
  z.strictObject({ do: z.literal('begin'), id, call: z.string().max(200) }),
  z.strictObject({ do: z.literal('did'), id, call: z.string().max(200), said: z.string().max(MOST_TOLD), worked: z.boolean(), undo: z.strictObject({ does: Ability, with: z.record(z.string(), z.unknown()) }).optional() }),
])
export type ToJobs = z.infer<typeof ToJobs>

export const newJob = () => newId()
/** Something is happening, or waits for them. */
export const isOpen = ({ stands }: Pick<Job, 'stands'>) => stands === 'going' || stands === 'asking' || stands === 'waits'
export const isWorking = ({ stands }: Pick<Job, 'stands'>) => stands === 'going'
/** What was really changed, and can be shown afterwards. */
export const didOf = ({ steps }: Pick<Job, 'steps'>) => steps.filter(({ looks, stands }) => !looks && stands !== 'no')
export const canUndo = (job: Pick<Job, 'steps'>) => job.steps.some(({ canUndo: can, stands }) => can && stands === 'done')

/* ---------- said to what's in front of them. Exact words only, so nothing they mean for somebody else is taken for an order ---------- */

const STOP = /^(?:(?:no|please|ok|okay) )*(?:stop|stop it|stop that|cancel|cancel it|cancel that|never ?mind|forget it)(?: (?:now|please))*$/
const UNDO = /^(?:(?:no|please|ok|okay) )*(?:undo|undo it|undo that|undo this|put it back|put that back|take it back|take that back|go back)(?: (?:now|please))*$/
const bare = (said: string) => said.toLowerCase().replaceAll(/[’']/g, '').replaceAll(/[^\p{L}\p{N} ]/gu, ' ').replaceAll(/\s+/g, ' ').trim()
export function saidToJob(said: string): 'stop' | 'undo' | undefined {
  const one = bare(said)
  return STOP.test(one) ? 'stop' : UNDO.test(one) ? 'undo' : undefined
}
