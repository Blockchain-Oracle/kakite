// The one way the app asks our server for anything. It gives back what it asked for, or a Fault with words a person can read.
import { FROM, fromApp } from '@kakite/core/device'
import { Fault, isFaultCode, type FaultCode } from '@kakite/core/faults'
import { FOR } from '@kakite/core/me'
import { device } from './this-device.ts'

const TOO_LONG_MS = 20_000
/** The sign-in library has its own names for these. */
const FROM_SIGN_IN: Record<string, FaultCode> = { INVALID_OTP: 'wrong-code', OTP_EXPIRED: 'code-too-old', TOO_MANY_ATTEMPTS: 'code-tries' }
/** The server's front door answers with these by itself while the app behind it is starting. */
const NOBODY_BEHIND_THE_DOOR = [502, 503, 504]
const TOO_MANY = 429

/** `as` is who a change is for. If somebody else is signed in by now, nothing happens. */
type Asking = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: unknown
  /** A piece of a film, sent as it is. */
  file?: Blob
  as?: string
  /** Goes out even if the page is closing. */
  last?: boolean
  within?: number
}

export async function ask<T>(path: string, { method = 'GET', body, file, as, last = false, within = TOO_LONG_MS }: Asking = {}): Promise<T> {
  const answer = await reach(path, { method, headers: { [FROM]: fromApp(device().app), ...(as && { [FOR]: as }), ...(body !== undefined && { 'content-type': 'application/json' }) }, ...(body !== undefined && { body: JSON.stringify(body) }), ...(file && { body: file }), keepalive: last, signal: AbortSignal.timeout(within) })
  if (!answer.ok) throw new Fault(await whatWentWrong(answer))
  return answer.json() as Promise<T>
}

/** A file, whole. It can be big, and a phone can be slow. */
export async function take(path: string, within = 120_000): Promise<Blob> {
  const answer = await reach(path, { headers: { [FROM]: fromApp(device().app) }, signal: AbortSignal.timeout(within) })
  if (!answer.ok) throw new Fault(await whatWentWrong(answer))
  return answer.blob()
}

/** The query library waits without a word until the internet is back. Whoever needs an answer now asks this first. */
export function needsInternet() {
  if (!navigator.onLine) throw new Fault('no-internet')
}

async function reach(path: string, asking: RequestInit) {
  try {
    return await fetch(path, asking)
  } catch (cause) {
    throw new Fault(navigator.onLine ? 'cant-reach-us' : 'no-internet', cause)
  }
}

async function whatWentWrong(answer: Response): Promise<FaultCode> {
  const said = (await answer.json().catch(() => undefined)) as { code?: string } | undefined
  if (isFaultCode(said?.code)) return said.code
  if (said?.code && FROM_SIGN_IN[said.code]) return FROM_SIGN_IN[said.code]!
  if (answer.status === TOO_MANY) return 'too-fast'
  return NOBODY_BEHIND_THE_DOOR.includes(answer.status) ? 'cant-reach-us' : 'broke'
}
