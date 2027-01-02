// What stands on the plate beside a meeting in another app. Only their side is there: what they say, what you missed, and what Kakite answered you. Your own side stands at the camera, so neither takes the other's place (rule 42).
import type { Person, TalkNow, Theirs } from './kinds.ts'
import { nameOf, SOMEONE } from './people.ts'
import { besideOf, lastOfTheirs } from './what-stands.ts'

export type SeenBeside = {
  now: Pick<TalkNow, 'lines' | 'missed' | 'getting'>
  /** Which sentence the signer is at. Nothing: nobody signs right now. */ signsAt?: number | undefined
  /** Your hands are up, or yours is on its way to them. Nobody can watch hands while using their own. */ isYours: boolean
  /** Kakite has answered you, and whoever signs the meeting signs that too. */ hasAnswer: boolean
  /** Something isn't right, and stands under their words. */ hasTrouble?: boolean
}
/** Why the newest of it isn't signed yet. */
export type Waits = 'hands' | 'answer'
export type StandsBeside =
  | { is: 'missed' }
  | { is: 'answer' }
  | { is: 'theirs'; lines: Theirs[]; waits?: Waits | undefined }
  | { is: 'getting ready'; part: number }
  | { is: 'nobody yet' }

export function standsBeside({ now, signsAt, isYours, hasAnswer, hasTrouble }: SeenBeside): StandsBeside {
  if (now.missed) return { is: 'missed' }
  const last = lastOfTheirs(now.lines),
    /** Nobody has signed it, and nobody is at it. */ isNew =
      last && (last.isDraft || (signsAt !== undefined && last.signed !== undefined && last.signed.from > signsAt))
  // Somebody talks while it's being answered. Their words stand there at once, and come right after it.
  if (hasAnswer && !isNew) return { is: 'answer' }
  const beside = besideOf(now.lines, signsAt, hasTrouble),
    // What they said last is what you answer, so it never goes away by itself.
    lines = beside.length ? beside : last ? [last] : []
  if (lines.length)
    return { is: 'theirs', lines, waits: isNew ? (hasAnswer ? 'answer' : isYours ? 'hands' : undefined) : undefined }
  return now.getting === undefined ? { is: 'nobody yet' } : { is: 'getting ready', part: now.getting }
}

export type Speaker = {
  name: string
  person?: Person | undefined
  /** Nobody has said who it is. */ isNew: boolean
  /** Which of several like that. */ n?: number | undefined
}
/** Whose words these are. In a meeting there are people who haven't said anything yet, so whoever talks has a name or is asked about, also while it's only one. */
export function speakerOf(
  { people, who }: Pick<TalkNow, 'people' | 'who'>,
  line: Pick<Theirs, 'voice' | 'name'>,
): Speaker {
  const person = people.find(({ id }) => id === line.voice),
    name = line.name ?? person?.name ?? (people.length < 2 ? who : undefined)
  if (name || person?.isMe) return { name: name ?? nameOf(person!), person, isNew: false }
  const isOneOfSome = person && people.filter((one) => !one.name && !one.isMe).length > 1
  return { name: isOneOfSome ? nameOf(person) : SOMEONE, person, isNew: true, n: isOneOfSome ? person.n : undefined }
}
export const WAITS: Record<Waits, string> = {
  hands: 'Signed to you when your hands are down',
  answer: 'Signed to you after Kakite’s answer',
}
