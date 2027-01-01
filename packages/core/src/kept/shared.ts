// Something signed, behind a link, for somebody else who signs. Whoever has the link can watch it, and needs no account.
import { z } from 'zod'
import type { Part } from '../signing/to-sign.ts'
import { MOST_TO_WRITE } from '../asking/writing.ts'
import type { Signer } from '../ways.ts'

/** Longer than this nobody watches it through, and it eats up most of a day's signing. */
export const MOST_SHARED_SECONDS = 180
/** How many somebody can have out there. */
export const MOST_SHARED = 100

export const ToShare = z.discriminatedUnion('do', [
  /** The device names it, so asked twice it's one link. `of`: what it was made from, when they want that behind it too. */
  z.strictObject({
    do: z.literal('give'),
    id: z.uuid(),
    words: z.string().trim().min(1).max(MOST_TO_WRITE),
    of: z.string().trim().min(1).max(MOST_TO_WRITE).optional(),
  }),
  z.strictObject({ do: z.literal('take back'), id: z.uuid() }),
])
export type ToShare = z.infer<typeof ToShare>

/** One link of theirs, as they see it. */
export type Shared = { id: string; address: string; words: string; hasOf: boolean; madeAt: string }
/** What's behind a link, for anybody who has it. */
export type Behind = { from?: string; signer: Signer; parts: Part[]; of?: string }

export const SHARED_AT = '/s'
export const filmAt = (code: string, part: number) => `/api/shared/${code}/${part}`
