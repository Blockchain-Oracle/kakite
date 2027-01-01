// The one way the app asks our server for anything. It gives back what it asked for, or a Fault with words a person can read.
import { FROM, fromApp } from '@kakite/core/device/device'
import { Fault, FROM_SIGN_IN, isFaultCode, type FaultCode } from '@kakite/core/faults'
import { FOR, WAITS_FOR } from '@kakite/core/me'
import { device } from './device.ts'

const TOO_LONG_MS = 20_000
/** The server's front door answers with these by itself while the app behind it is starting. */
const NOBODY_BEHIND_THE_DOOR = [502, 503, 504]
const TOO_MANY = 429

/** `as` is who a change is for. If somebody else is signed in by now, nothing happens. */
type Asking = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: unknown
  /** A piece of a film, sent as it is, or a file with its picture. */
  file?: Blob | FormData
  as?: string
  /** Whose things still wait on this device. It's asked if those people are still there. */
  waits?: string[]
  /** What else the server wants to know, in a header. */
  with?: Record<string, string>
  /** Goes out even if the page is closing. */
  last?: boolean
  within?: number
  /** They don't want it any more. */
  gone?: AbortSignal
}

export async function ask<T>(path: string, asked: Asking = {}): Promise<T> {
  return (await got(path, asked)).json() as Promise<T>
}

/** A file, whole. It can be big, and a phone can be slow. */
export const take = async (path: string, asked: Asking = {}): Promise<Blob> =>
  (await got(path, { within: 120_000, ...asked })).blob()

async function got(
  path: string,
  { method = 'GET', body, file, as, with: more, waits = [], last = false, within = TOO_LONG_MS, gone }: Asking,
) {
  const answer = await reach(path, {
    method,
    headers: {
      [FROM]: fromApp(device().app),
      ...more,
      ...(as && { [FOR]: as }),
      ...(waits.length > 0 && { [WAITS_FOR]: waits.join() }),
      ...(body !== undefined && { 'content-type': 'application/json' }),
    },
    ...(body !== undefined && { body: JSON.stringify(body) }),
    ...(file && { body: file }),
    keepalive: last,
    signal: AbortSignal.any([AbortSignal.timeout(within), ...(gone ? [gone] : [])]),
  })
  if (!answer.ok) throw new Fault(await whatWentWrong(answer))
  return answer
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
