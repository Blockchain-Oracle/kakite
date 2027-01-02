// Everything Kakite can do, in one list (rule 69): for the buttons, for what you sign, and for the AI. Nothing else in the code knows a deed by its name.
import { z } from 'zod'
import { AGAIN } from './again.ts'
import { CODE_TO_SIGN_IN } from './code.ts'
import { COMPUTER, type OnComputer } from './computer.ts'
import { DAY } from './day.ts'
import { FILES } from './file.ts'
import type { At, Deed, Did } from './deed.ts'
import { ANSWER } from './answer.ts'
import { ATTACHED } from './attached.ts'
import { INBOX } from './inbox.ts'
import { KAKITE, type OnKakite } from './kakite.ts'
import { THE_LETTER } from './letter.ts'
import { LOOKOUT } from './lookout.ts'
import { NOTES } from './notes.ts'
import { PUT_AWAY } from './put-away.ts'
import { TEACH } from './teach.ts'
import { TELL } from './tell.ts'
import { TIME } from './time.ts'
import { TIMES } from './times.ts'

export const DEEDS = {
  ...COMPUTER,
  ...TIME,
  ...AGAIN,
  ...TEACH,
  ...NOTES,
  ...INBOX,
  ...DAY,
  ...TIMES,
  ...LOOKOUT,
  ...PUT_AWAY,
  ...ATTACHED,
  ...THE_LETTER,
  ...ANSWER,
  ...CODE_TO_SIGN_IN,
  ...TELL,
  ...KAKITE,
  // Anything can be the name of a file, so this is heard last.
  ...FILES,
}
export type DeedName = keyof typeof DEEDS
const all: Record<DeedName, Deed> = DEEDS
export const DEED_NAMES = Object.keys(DEEDS) as DeedName[]
export const isDeed = (name: string): name is DeedName => Object.hasOwn(DEEDS, name)
export const deedOf = (name: DeedName): Deed => all[name]
/** What goes with each of them. */
export type With<Name extends DeedName> = z.infer<(typeof DEEDS)[Name]['takes']>

/** What happens on the very device in front of them. The server asks for these, and that device does them. */
export type Ability = OnComputer | OnKakite
export const Ability = z.enum([...Object.keys(COMPUTER), ...Object.keys(KAKITE)] as [Ability, ...Ability[]])
export type DidHere = Did<Ability>
/** Done step by step in the window of another app, and ready for one last press. */
const IN_A_WINDOW = ['use', 'write_there', 'fill_in'] as const satisfies Ability[]
export type InAWindow = (typeof IN_A_WINDOW)[number]
export const isInAWindow = (name: Ability): name is InAWindow => (IN_A_WINDOW as readonly Ability[]).includes(name)
/** `job`: the request it's for. */
export type DoesHere = Partial<Record<Ability, (what: never, job: string) => Promise<DidHere>>>

/** The thing it becomes: a timer, an alarm, a reminder. Looked at once more, because it may come from a rule, a button or the AI. */
export const madeBy = (name: DeedName, what: Record<string, unknown>, at: At) => {
  const { takes, makes } = deedOf(name)
  return makes?.(takes.parse(what) as never, at)
}
/** What stands on its button: "Open Discord". What isn't known is left out. */
export const buttonOf = (name: DeedName, what: Record<string, unknown> = {}) =>
  deedOf(name)
    .says.replaceAll(/\s*\{(\w+)\}/g, (_, key: string) => {
      const its = what[key]
      return its === undefined ? '' : ` ${Array.isArray(its) ? its.join(' and ') : String(its)}`
    })
    .trim()
/** The same entry, the way the AI is told about it. */
export function shapeOf(name: DeedName) {
  const { $schema: _, ...shape } = z.toJSONSchema(deedOf(name).takes) as {
    $schema?: string
    properties?: object
    required?: string[]
  }
  return { tells: deedOf(name).tells, ...shape }
}
