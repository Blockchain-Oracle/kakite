// What's in front of someone when they sign: a message, a thread, a page or a letter. The same shape wherever it comes from,
// so nothing after this ever has to know which app it was.
import * as z from 'zod/mini'
import { LONGEST_IN_BOX, LONGEST_LABEL, MOST_BOXES, MOST_IN_FRONT, MOST_REPLIES } from '../constants/mind'

const short = z.optional(z.string().check(z.maxLength(300)))

/** One box of a form. */
export const formBox = z.object({
  id: z.string().check(z.minLength(1), z.maxLength(40)),
  /** What stands beside it, and the shape it wants: "Date of birth (DD/MM/YYYY)". */
  label: z.string().check(z.minLength(1), z.maxLength(LONGEST_LABEL)),
  /** What's in it now. */
  text: z.string().check(z.maxLength(LONGEST_IN_BOX)),
  /** A list, a tick or a date picker is "pick": nothing can be written in it, so they choose it themselves. */
  kind: z.enum(['line', 'lines', 'pick']),
})
export type FormBox = z.infer<typeof formBox>

export const front = z.object({
  /** In reading order. In a conversation the newest is last. */
  text: z.string().check(z.minLength(1), z.maxLength(MOST_IN_FRONT)),
  app: short,
  /** The window's or the page's own title. */
  title: short,
  /** The page's address without what comes after it: "mail.google.com". */
  site: short,
  /** Only this part of it was selected, so that's what it's about. */
  selected: z.optional(z.string().check(z.maxLength(MOST_IN_FRONT))),
  /** It isn't on their screen: it was just said in the call they're in, and captions wrote it down. */
  isTalk: z.optional(z.boolean()),
  /** There was more than we could read, so nothing may be said about all of it. */
  isPart: z.optional(z.boolean()),
  /** What they've already written in the box they're in. */
  draft: z.optional(z.string().check(z.maxLength(2_000))),
  /** There's more than one box to write in, so it's a form. */
  boxes: z.optional(z.array(formBox).check(z.maxLength(MOST_BOXES))),
})
export type Front = z.infer<typeof front>

/** Three ways to answer, never three ways to say yes. */
export const REPLY_KINDS = ['yes', 'no', 'later', 'other'] as const
const reply = z.object({ text: z.string(), kind: z.enum(REPLY_KINDS) })
export type Reply = z.infer<typeof reply>

/** What it says and what they want, in a breath. */
export const look = z.object({
  /** "Sam wants to move Thursday to Friday at 3." */
  says: z.string(),
  /** "Sam needs a yes or no." Null when nobody is waiting for anything. */
  wants: z.nullable(z.string()),
  replies: z.array(reply).check(z.maxLength(MOST_REPLIES)),
})
export type Look = z.infer<typeof look>

export const lookRequest = z.object({ front, now: z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)) })
export type LookRequest = z.infer<typeof lookRequest>
