// How somebody likes Kakite to be. It's theirs and not the device's: the same on their phone and their computer.
import { z } from 'zod'
import { MayDo, USUAL_MAY } from './apps.ts'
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
  /** Asked the first time they want one. */
  voice: Voice.nullable(),
})
export type Ways = z.infer<typeof Ways>
export const USUAL_WAYS: Ways = { tidy: 'little', official: 'formal', friends: 'warm', else: 'plain', languages: ['en'], apps: USUAL_MAY, learns: true, voice: null }
/** What somebody changed. A piece that adds a way adds it above. */
export const SomeWays = Ways.partial()
export type SomeWays = z.infer<typeof SomeWays>
