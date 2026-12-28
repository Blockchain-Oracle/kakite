// What a person has in Kakite. Every kind is saved, found, shared between devices and deleted the same way.
// A piece that needs a new kind adds it to BODIES, with what's inside it.
import { v7 as newId } from 'uuid'
import { z } from 'zod'

export const MOST_WORDS = 100_000
/** The database can't hold this one. Nobody types it, but pasting can bring it along. */
const NOTHING = '\0'
const plainText = z.string().max(MOST_WORDS).refine((words) => !words.includes(NOTHING))

const BODIES = {
  /** Something they signed or typed to keep. `signed` is what they first said, when it was tidied or written out. */
  note: z.strictObject({ signed: plainText.optional() }),
} as const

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
export const News = z.object({ person: z.string(), n: z.number().int(), more: z.boolean(), things: z.array(Thing) })

export type Change = z.infer<typeof Change>
export type Thing = z.infer<typeof Thing>
export type News = z.infer<typeof News>

/** Names a change, just before it's kept. */
export const changeOf = ({ saw, words, ...what }: Omit<Change, 'mark'>): Change => ({ ...what, words: words.replaceAll(NOTHING, ''), mark: newId(), saw: saw.slice(-MOST_MARKS) })
export const newNote = (words: string) => changeOf({ id: newId(), saw: [], kind: 'note', words, body: {}, madeAt: new Date().toISOString(), gone: false })
/** The same thing again, changed by somebody who can see `before`. */
export const nextOf = (before: Change, to: Partial<Pick<Change, 'words' | 'body' | 'gone'>>) => changeOf({ ...before, ...to, saw: [...before.saw, before.mark] })
