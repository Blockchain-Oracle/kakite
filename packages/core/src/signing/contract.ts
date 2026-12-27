// What our server and our two apps say to each other about signing.
import * as z from 'zod/mini'
import { MAX_HINT_LENGTH, MAX_PIECES, MAX_TIDY_LENGTH } from '../constants/signing'
import { MOST, MOST_NAMES_SENT, nameHint } from '../mine/contract'
import { WRITTEN } from '../mine/languages'

export const FAILURES = [
  'not-allowed',
  /** This person, or their home, has used today's share. */
  'your-day-used',
  /** Everyone together has. */
  'day-used',
  'busy',
  'no-credit',
  'bad-video',
  'too-long',
  /** The server no longer has the clip. Sending it again fixes it, so nobody sees this one. */
  'clip-gone',
  'offline',
  'too-slow',
  'unknown',
] as const
export type Failure = (typeof FAILURES)[number]

const FINAL = new Set<string>(['not-allowed', 'no-credit', 'your-day-used', 'day-used'] satisfies Failure[])
/** Reading the recording would be refused for the same reason, so there's no point in signing on. */
export const isFinal = (why?: string) => why !== undefined && FINAL.has(why)

export class SigningError extends Error {
  constructor(readonly failure: Failure, options?: ErrorOptions) {
    super(failure, options)
  }
}

export const passRequest = z.object({ avatar: z.boolean() })
/** Names and words to listen or look for. */
export const hintText = z.string().check(z.maxLength(MAX_HINT_LENGTH))

/** Seconds of signing left today. Said on screen only when it's nearly gone. */
const left = z.number()

export const livePass = z.object({
  id: z.uuid(),
  left,
  secret: z.string(),
  expiresAt: z.number(),
  iceServers: z.array(
    z.object({
      urls: z.union([z.string(), z.array(z.string())]),
      username: z.optional(z.string()),
      credential: z.optional(z.string()),
    }),
  ),
})
export type LivePass = z.infer<typeof livePass>

/** A live turn started, or ended after so many seconds of signing. */
export const turnReport = z.discriminatedUnion('now', [
  z.object({ now: z.literal('started') }),
  z.object({ now: z.literal('ended'), seconds: z.number() }),
])
export type TurnReport = z.infer<typeof turnReport>
export const allowance = z.object({ left })

/** Given to a clip once, when it's filmed. Asking again about the same clip never pays twice. */
export const clipId = z.uuid()
/** Which model reads a recording. The second reading always goes to the one that hasn't read it yet. */
export const reader = z.enum(['careful', 'quick'])
export type Reader = z.infer<typeof reader>

export const readingRequest = z.object({
  clip: clipId,
  pieces: z.int().check(z.minimum(1), z.maximum(MAX_PIECES)),
  type: z.enum(['video/mp4', 'video/webm']),
  reader,
  /** The check of something already read once. */
  isCheck: z.boolean(),
  hint: z.optional(hintText),
})
export type ReadingRequest = z.infer<typeof readingRequest>

const segment = z.object({ id: z.string(), start: z.number(), end: z.number(), text: z.string() })
export type Segment = z.infer<typeof segment>

export const words = z.object({
  text: z.string(),
  confidence: z.nullable(z.number()),
  segments: z.array(segment),
})
export type Words = z.infer<typeof words>

export const reading = z.discriminatedUnion('status', [
  z.object({ status: z.literal('reading') }),
  z.object({ status: z.literal('done'), words }),
  z.object({ status: z.literal('failed'), failure: z.enum(FAILURES) }),
])
export type Reading = z.infer<typeof reading>

/** Their names and words, so they're spelled right. */
export const names = z.array(nameHint).check(z.maxLength(MOST_NAMES_SENT))
export const signedText = z.string().check(z.minLength(1), z.maxLength(MAX_TIDY_LENGTH))
/** How it should sound: one of ours, or the way they asked for themselves, in their own words. */
export const tidyLevel = z.union([z.enum(['tidy', 'polished']), z.object({ how: z.string().check(z.minLength(1), z.maxLength(MOST.how)) })])
export const tidyRequest = z.object({
  text: signedText,
  level: tidyLevel,
  names: z.optional(names),
})
export type TidyRequest = z.infer<typeof tidyRequest>

/** Kept in the order the model writes it: the text comes first. */
export const tidied = z.object({
  text: z.string(),
  changed: z.array(z.object({ was: z.string(), now: z.string() })),
  check: z.array(z.string()),
})
export type Tidied = z.infer<typeof tidied>

export const failureBody = z.object({ failure: z.enum(FAILURES) })

/** Whether the two companies we lean on are answering. "Used": today's signing is gone for everyone. "Unknown": nothing was asked of them yet. */
export const runningNow = z.object({ signing: z.enum(['up', 'down', 'used', 'unknown']), writing: z.enum(['up', 'down', 'unknown']) })
export type RunningNow = z.infer<typeof runningNow>
/** The same with our own server, which can't say of itself that it's down. */
export type Running = RunningNow & { server: 'up' | 'down' }

export const translateRequest = z.object({ text: signedText, to: z.enum(WRITTEN) })
export type TranslateRequest = z.infer<typeof translateRequest>
export const translated = z.object({ text: z.string() })

/** What was read wrong, piece by piece, for the people who make the reader. */
export const misreadReport = z.object({
  pieces: z.array(z.object({ id: z.string().check(z.regex(/^[\w-]{1,100}$/)), meant: z.string().check(z.maxLength(MAX_TIDY_LENGTH)) })).check(z.minLength(1), z.maxLength(20)),
})
export type MisreadReport = z.infer<typeof misreadReport>
