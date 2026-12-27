// What our server and our two apps say to each other about reading a letter to someone.
import * as z from 'zod/mini'
import { LETTER_FILES, LONGEST_SENTENCE, MOST_FILE_BYTES, MOST_TO_READ } from '../constants/reading'

export const filmRequest = z.object({ text: z.string().check(z.minLength(1), z.maxLength(LONGEST_SENTENCE + 60)) })

export const letterRequest = z.union([
  z.object({ text: z.string().check(z.minLength(1), z.maxLength(MOST_TO_READ)) }),
  /** A photo of a letter, a screenshot, or a PDF, as base64. */
  z.object({ type: z.enum(LETTER_FILES), data: z.string().check(z.minLength(1), z.maxLength(Math.ceil(MOST_FILE_BYTES / 3) * 4)) }),
])
export type LetterRequest = z.infer<typeof letterRequest>

/** A word they pressed, and only the sentence it stands in. */
export const wordRequest = z.object({ word: z.string().check(z.minLength(1), z.maxLength(40)), sentence: z.string().check(z.minLength(1), z.maxLength(LONGEST_SENTENCE + 60)) })
export type WordRequest = z.infer<typeof wordRequest>
/** What it means there, in words anyone knows. */
export const wordAnswer = z.object({ meaning: z.string() })

/** The letter in English. Unless it was in English, also what it said, and the code of its language, such as "es". */
export const letter = z.object({ english: z.string(), original: z.optional(z.string()), language: z.optional(z.string()) })
export type Letter = z.infer<typeof letter>
