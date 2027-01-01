// Exact words for one person they know, put together by a rule: "Can we have lunch on Tuesday at one?". They picked them, and only where they go is still looked up. They always see them on a card first.
import { z } from 'zod'

export const Writes = z.strictObject({
  /** Our own id for that person. */ to: z.uuid(),
  words: z.string().trim().min(1).max(600),
  /** What's over an email: "Lunch". */ about: z.string().trim().min(1).max(80),
  /** The time of theirs it asks for. Their own day stands under it. */
  time: z.strictObject({ from: z.iso.datetime(), until: z.iso.datetime() }).optional(),
})
export type Writes = z.infer<typeof Writes>
