// How somebody likes Kakite to be. It's theirs and not the device's: the same on their phone and their computer.
import { z } from 'zod'
import { MayDo, USUAL_MAY } from './apps/app.ts'

/** How much it tidies. With "nothing", your words stay as they were read. */
export const Tidy = z.enum(['nothing', 'little', 'lot'])
export type Tidy = z.infer<typeof Tidy>

/** Who it's for decides how it sounds, and never the name of an app: an app nobody listed has to work too. */
export const FOR = ['official', 'friends', 'else'] as const
export type For = (typeof FOR)[number]
export const Tone = z.enum(['warm', 'plain', 'formal'])
export type Tone = z.infer<typeof Tone>

/** How long a way of writing can be, that they gave a name. It goes along with everything they sign. */
export const MOST_HOW = 600

/** Who signs to you. Sign-Speak has these three. */
export const Signer = z.enum(['one', 'two', 'three'])
export type Signer = z.infer<typeof Signer>
/** What Kakite says to you: signed, written, or both. What it writes for somebody else is always words. */
export const AnswersIn = z.enum(['signs', 'words', 'both'])
export type AnswersIn = z.infer<typeof AnswersIn>

/** A sound in another app: a meeting, a video, a voice message. It asks each time, until they say that it needn't (rule 35). */
export const Sounds = z.enum(['ask', 'always'])
export type Sounds = z.infer<typeof Sounds>

/** The words of a talk, when it's over. */
export const Keeps = z.enum(['ask', 'always', 'never'])
export type Keeps = z.infer<typeof Keeps>

export const Ways = z.strictObject({
  tidy: Tidy,
  official: Tone,
  friends: Tone,
  else: Tone,
  /** What may just be done in every app they connect. */
  apps: MayDo,
  /** An answer sounds like what they sent before. */
  learns: z.boolean(),
  /** New people and new lines about them are remembered. Off, what's known stays. */
  remembers: z.boolean(),
  signer: Signer,
  answers: AnswersIn,
  /** The signer signs slower, always. */
  slower: z.boolean(),
  /** The words of a talk stay when it's over. */
  keeps: Keeps,
  sounds: Sounds,
  /** They've read who hears a conversation, and what it isn't for. Once for them, not for each computer (rule 74). */
  knowsTalks: z.boolean(),
})
export type Ways = z.infer<typeof Ways>
export const USUAL_WAYS: Ways = {
  tidy: 'little',
  official: 'formal',
  friends: 'warm',
  else: 'plain',
  apps: USUAL_MAY,
  learns: true,
  remembers: true,
  signer: 'two',
  answers: 'both',
  slower: false,
  keeps: 'ask',
  sounds: 'ask',
  knowsTalks: false,
}
/** What somebody changed. A piece that adds a way adds it above. */
export const SomeWays = Ways.partial()
export type SomeWays = z.infer<typeof SomeWays>
