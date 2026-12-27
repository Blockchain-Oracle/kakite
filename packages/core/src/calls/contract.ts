// What our server and our two apps say to each other about a call.
import * as z from 'zod/mini'
import { MOST_FOR_NOTES, MOST_TO_SAY, VOICES } from '../constants/calls'
import { LANGUAGES } from '../i18n'
import { allowance, hintText, livePass } from '../signing/contract'

/** Seconds of listening left today. It has a share of its own, because it costs far less than signing. */
const hearing = z.number()

export const callPassRequest = z.object({ /** Names to listen for. */ hint: z.optional(hintText) })
export const callPass = z.extend(livePass, { hearing })
export type CallPass = z.infer<typeof callPass>

/** All of it so far, so a report that got lost doesn't matter. */
export const callReport = z.object({ heard: z.number().check(z.minimum(0)), read: z.number().check(z.minimum(0)) })
export type CallReport = z.infer<typeof callReport>
export const callAllowance = z.extend(allowance, { hearing })
export type CallAllowance = z.infer<typeof callAllowance>

export const speechRequest = z.object({ text: z.string().check(z.minLength(1), z.maxLength(MOST_TO_SAY)), voice: z.enum(VOICES) })

/** Everything that was said, in order. We can't tell people apart, so it's them or you. */
export const talkLines = z.array(z.object({ by: z.enum(['them', 'you']), text: z.string().check(z.maxLength(MOST_FOR_NOTES)) })).check(
  z.minLength(1),
  z.maxLength(4_000),
  z.refine((lines) => lines.reduce((many, { text }) => many + text.length, 0) <= MOST_FOR_NOTES),
)
export type TalkLine = z.infer<typeof talkLines>[number]

export const notesRequest = z.object({
  lines: talkLines,
  language: z.enum(LANGUAGES),
  /** A video or a show: nobody in it was talking to them. */
  isWatched: z.optional(z.boolean()),
})
export type NotesRequest = z.infer<typeof notesRequest>

export const notes = z.object({
  title: z.string(),
  about: z.string(),
  /** What the others asked of them, each one ready to become a reminder. */
  asked: z.array(z.string()),
})
export type Notes = z.infer<typeof notes>
