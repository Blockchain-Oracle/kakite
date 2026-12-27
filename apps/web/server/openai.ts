import 'server-only'
import OpenAI, { APIConnectionTimeoutError, APIError } from 'openai'
import { SigningError } from '@app/core/signing/contract'
import { openAiKey } from './env'
import { noted } from './running'

let client: OpenAI | undefined
export const openai = () => (client ??= new OpenAI({ apiKey: openAiKey(), maxRetries: 1, fetch: noted('writing') }))

/** Logs what kind of trouble it was, never what was signed, and gives it one of our own reasons. */
export const asOurs = (doing: string) => (cause: unknown) => {
  if (cause instanceof APIError) console.error(`openai: ${doing} failed with ${cause.status ?? ''} ${cause.code ?? cause.name}`)
  return new SigningError(cause instanceof APIConnectionTimeoutError ? 'too-slow' : 'unknown', { cause })
}
