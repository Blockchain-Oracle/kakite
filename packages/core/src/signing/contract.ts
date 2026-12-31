// What the apps and our server say to each other about signing.
import { z } from 'zod'
import { PLAYS } from '../hearing/numbers.ts'
import { Signer } from '../ways.ts'
import { MOST_HINT, MOST_PIECES, MOST_SIGNED_AT_ONCE } from './numbers.ts'

const Seconds = z.number().min(0).max(86_400)

/** How many seconds somebody can still sign today. When it's nothing: from when there's more. */
export const Left = z.object({ left: z.number(), until: z.iso.datetime().optional() })

/** Ways for two devices to reach each other, straight or round through somebody in between. */
export const IceServers = z.array(
  z.object({
    urls: z.union([z.string(), z.array(z.string())]),
    username: z.string().optional(),
    credential: z.string().optional(),
  }),
)
export type IceServers = z.infer<typeof IceServers>

/** The same line reads you and signs back. Who signs is fixed when it's opened. */
export const LineWanted = z.strictObject({ signer: Signer })

/** A line to Sign-Speak. The secret opens one call, within two minutes. */
export const LinePass = Left.extend({
  id: z.uuid(),
  secret: z.string(),
  iceServers: IceServers,
})

/** `call` is Sign-Speak's own name for it, so our server can hang up when the app is gone. */
export const LineNews = z.strictObject({
  now: z.enum(['here', 'over']),
  seconds: Seconds,
  call: z
    .string()
    .regex(/^[\w-]{1,100}$/)
    .optional(),
})

/** One sentence, to be signed on a film. */
export const ToSignBack = z.strictObject({ signs: z.string().trim().min(1).max(MOST_SIGNED_AT_ONCE), signer: Signer })

/** The device names the film and the reading, so asking twice is one reading. */
export const ReadingWanted = z.strictObject({
  id: z.uuid(),
  film: z.uuid(),
  pieces: z.number().int().min(1).max(MOST_PIECES),
  type: z.enum(['video/mp4', 'video/webm']),
  seconds: Seconds.positive(),
  /** Read by the careful one, to compare with what the quick one said. */
  careful: z.boolean(),
  hint: z.string().max(MOST_HINT).optional(),
})

const SoundType = z.enum(['audio/ogg', 'audio/mpeg', 'audio/mp4', 'audio/wav'])
export type SoundType = z.infer<typeof SoundType>
/** What's said in a voice message or a video, for a device that can't hear it by itself. The picture stays there. */
export const HearingWanted = z.strictObject({
  id: z.uuid(),
  film: z.uuid(),
  pieces: z.number().int().min(1).max(MOST_PIECES),
  type: SoundType,
  seconds: Seconds.positive().max(PLAYS.longestSentS),
})

/** Times in seconds on the exact clip uploaded for recognition. A segment is a phrase, not a word. */
export const Phrases = z.array(
  z
    .object({ start: z.number().nonnegative(), end: z.number().positive(), text: z.string() })
    .refine(({ start, end }) => end > start),
)
export type Phrase = z.infer<typeof Phrases>[number]
export const Reading = z.discriminatedUnion('now', [
  z.object({ now: z.literal('reading') }),
  z.object({ now: z.literal('read'), words: z.string(), segments: Phrases.optional() }),
  z.object({ now: z.literal('unreadable') }),
])

export type Left = z.infer<typeof Left>
export type LinePass = z.infer<typeof LinePass>
export type LineNews = z.infer<typeof LineNews>
export type LineWanted = z.infer<typeof LineWanted>
export type ToSignBack = z.infer<typeof ToSignBack>
export type ReadingWanted = z.infer<typeof ReadingWanted>
export type HearingWanted = z.infer<typeof HearingWanted>
export type Reading = z.infer<typeof Reading>
