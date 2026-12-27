// How the two apps ask our own server for something, and hear why not.
import type * as z from 'zod/mini'
import { type Failure, SigningError, failureBody } from './contract'

/** `base` is our server's address, for the Mac app. */
export type Call = { base?: string; signal?: AbortSignal }

type Request = RequestInit & { base?: string }

const listeners = new Set<(why: Failure) => void>()
/** Whoever says on screen what's down wants to know when something just failed. */
export const onTrouble = (listener: (why: Failure) => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
export const trouble = (why: Failure, options?: ErrorOptions) => {
  for (const tell of listeners) tell(why)
  return new SigningError(why, options)
}

/** Our server's answer, or one short reason of our own why there isn't one. */
export async function send(path: string, { base = '', ...init }: Request) {
  const response = await fetch(`${base}${path}`, init).catch((cause: unknown) => {
    if (init.signal?.aborted) throw cause
    throw trouble('offline', { cause })
  })
  if (response.ok) return response
  const known = failureBody.safeParse(await response.json().catch(() => null))
  throw trouble(known.success ? known.data.failure : 'unknown')
}

export async function ask<Schema extends z.ZodMiniType>(schema: Schema, path: string, request: Request) {
  const response = await send(path, request)
  const checked = schema.safeParse(await response.json().catch(() => null))
  if (!checked.success) throw trouble('unknown')
  return checked.data
}

export const asJson = (body: unknown, method = 'POST') => ({
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
})
