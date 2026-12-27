// What our server and our two apps say to each other about changing a text that's already there.
import * as z from 'zod/mini'
import { MOST_TO_REWRITE } from '../constants/writing'
import { MAX_TIDY_LENGTH } from '../constants/signing'

/** One press each. "Longer" isn't one of them: it would have to say things nobody said. */
export const WAYS_TO_REWRITE = ['shorter', 'simpler', 'friendlier', 'formal'] as const
export type WayToRewrite = (typeof WAYS_TO_REWRITE)[number]

export const rewriteRequest = z.object({
  text: z.string().check(z.minLength(1), z.maxLength(MOST_TO_REWRITE)),
  /** One of ours, or what they signed: "Say Friday instead of Thursday." */
  how: z.union([z.enum(WAYS_TO_REWRITE), z.object({ signed: z.string().check(z.minLength(1), z.maxLength(MAX_TIDY_LENGTH)) })]),
})
export type RewriteRequest = z.infer<typeof rewriteRequest>
export type HowToRewrite = RewriteRequest['how']

export const rewritten = z.object({ text: z.string() })
