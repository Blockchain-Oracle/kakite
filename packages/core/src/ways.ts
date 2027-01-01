// How somebody likes Kakite to be. It's theirs and not the device's: the same on their phone and their computer.
import { z } from 'zod'
import { MayDo, USUAL_MAY } from './apps/app.ts'
import { Language, MOST_LANGUAGES } from './languages.ts'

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

/** Who says it when they answer with a voice. It's never made to sound like them. */
export const Voice = z.enum(['woman', 'man'])
export type Voice = z.infer<typeof Voice>

/** Who signs to you. Sign-Speak has these three. */
export const Signer = z.enum(['one', 'two', 'three'])
export type Signer = z.infer<typeof Signer>
/** What Kakite says to you: signed, written, or both. What it writes for somebody else is always words. */
export const AnswersIn = z.enum(['signs', 'words', 'both'])
export type AnswersIn = z.infer<typeof AnswersIn>

/** The words of a talk, when it's over. Every talk is only kept by itself when the others were told. */
export const Keeps = z.enum(['ask', 'always', 'never'])
export type Keeps = z.infer<typeof Keeps>

export const Ways = z.strictObject({
  tidy: Tidy,
  official: Tone,
  friends: Tone,
  else: Tone,
  /** What it writes in. The first is the usual one, the others are one press away. */
  languages: z.array(Language).min(1).max(MOST_LANGUAGES),
  /** What may just be done in every app they connect. */
  apps: MayDo,
  /** An answer sounds like what they sent before. */
  learns: z.boolean(),
  /** New people and new lines about them are remembered. Off, what's known stays. */
  remembers: z.boolean(),
  /** Asked the first time they want one. */
  voice: Voice.nullable(),
  signer: Signer,
  answers: AnswersIn,
  /** The signer signs slower, always. */
  slower: z.boolean(),
  /** The English stands under the signer. */
  beside: z.boolean(),
  /** The words of a talk stay when it's over. */
  keeps: Keeps,
})
export type Ways = z.infer<typeof Ways>
export const USUAL_WAYS: Ways = {
  tidy: 'little',
  official: 'formal',
  friends: 'warm',
  else: 'plain',
  languages: ['en'],
  apps: USUAL_MAY,
  learns: true,
  remembers: true,
  voice: null,
  signer: 'two',
  answers: 'both',
  slower: false,
  beside: true,
  keeps: 'ask',
}
/** What somebody changed. A piece that adds a way adds it above. */
export const SomeWays = Ways.partial()
export type SomeWays = z.infer<typeof SomeWays>
