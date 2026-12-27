// What becomes of something signed. One question goes to our server, and one of a few kinds of answer comes back.
// It only ever proposes: words wait for a press, and so does everything that changes something.
import * as z from 'zod/mini'
import { app } from '../connected/contract'
import { MOST_THINGS, MOST_EARLIER } from '../constants/mind'
import { canRun, plan } from '../doing/contract'
import { front } from '../front/contract'
import { remembered } from '../memory/contract'
import { names, signedText, tidied, tidyLevel } from '../signing/contract'

const now = z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/))

export const mindRequest = z.object({
  signed: signedText,
  front: z.optional(front),
  level: tidyLevel,
  /** Their own clock, such as 2026-12-26T15:40. */
  now,
  /** They pressed for one or the other, so it isn't guessed any more. */
  must: z.optional(z.enum(['write', 'do', 'know', /** These words are finished, and go to whoever they're answering. */ 'send'])),
  /** What they picked when it had to ask. */
  told: z.optional(z.object({ asked: z.string().check(z.maxLength(300)), answer: z.string().check(z.maxLength(300)) })),
  /** What they asked just before and were told. */
  earlier: z.optional(z.array(z.object({ asked: z.string().check(z.maxLength(600)), answer: z.string().check(z.maxLength(4_000)) })).check(z.maxLength(MOST_EARLIER))),
  names: z.optional(names),
  canRun,
  /** What came to mind, on their device. Left out when it has nothing to do with this. */
  remembered: z.optional(remembered),
})
export type MindRequest = z.infer<typeof mindRequest>

/** A turn that waits on our server for one more thing from here. Each step can be answered once. */
export const pausedTurn = z.object({ turn: z.string().check(z.regex(/^[\w-]{20,60}$/)), step: z.number() })
export type PausedTurn = z.infer<typeof pausedTurn>
export const appShown = z.object({ slug: app.shape.slug, name: app.shape.name })
export type AppShown = z.infer<typeof appShown>

export const thought = z.discriminatedUnion('kind', [
  /** Words for someone. "borrowed" is every day, number and name in it that they didn't sign, but that stands in front of them. */
  z.object({
    kind: z.literal('write'),
    ...tidied.shape,
    borrowed: z.array(z.string()),
    /** The same for what came out of the memory, with the line it's from. */
    recalled: z.optional(z.array(z.object({ fact: z.string(), line: z.string() }))),
  }),
  /** They asked, and it says so in front of them or in what's remembered: then "from" is the lines it's in. */
  z.object({ kind: z.literal('tell'), question: z.string(), text: z.string(), from: z.optional(z.array(z.string())), /** The apps of theirs it looked in for this. */ looked: z.optional(z.array(appShown)) }),
  /** They asked about something from before, and nothing says so. */
  z.object({ kind: z.literal('unknown'), question: z.string() }),
  /** Things to do. One card, one press. */
  z.object({ kind: z.literal('do'), things: z.array(plan).check(z.minLength(1), z.maxLength(MOST_THINGS)) }),
  /** Only the web can answer it. */
  z.object({ kind: z.literal('find'), question: z.string() }),
  /** One thing is missing, and it can't be left for them to fill in. */
  z.object({ kind: z.literal('ask'), question: z.string(), choices: z.array(z.string()), /** The apps of theirs it looked in for them. */ looked: z.optional(z.array(appShown)), /** It goes on from where it was once they pick. */ paused: z.optional(pausedTurn) }),
  /** It takes an app they haven't connected, or whose permission has ended. */
  z.object({ kind: z.literal('connect'), app }),
  /** Out of time, or wrong twice. Nothing half done is shown. */
  z.object({ kind: z.literal('unfinished') }),
  z.object({ kind: z.literal('cannot') }),
])
export type Thought = z.infer<typeof thought>
export type ThoughtOf<Kind extends Thought['kind']> = Extract<Thought, { kind: Kind }>
