// What our whole Sign-Speak account has left, by Sign-Speak's own count. Our own count relies on browsers telling us
// how long someone signed. This one doesn't, so it's what keeps the judges' share safe.
import 'server-only'
import * as z from 'zod'
import { SIGN_API } from '@app/core/constants/origins'
import { signSpeakKey } from './env'
import type { Pool } from './ledger'
import { noted } from './running'

const FIRST_DAY = Date.UTC(2026, 11, 1) / 1_000
const LOOK_AGAIN_MS = 5 * 60_000
const TIMEOUT_MS = 10_000
/** The event's credit: $100. Visitors may use most of it, then the rest is for judges. */
const CREDITS = 400
const KEPT_FOR_JUDGES = { credits: 140, seconds: 7_200 }

const report = z.object({
  quota: z.object({ input_seconds: z.object({ limit_seconds: z.number().nullable(), used_seconds: z.number() }) }),
  data: z.array(z.object({ credits: z.number().optional() })),
})

let left = { credits: CREDITS, seconds: Number.POSITIVE_INFINITY }
let lookedAt = 0

export async function lookAtAccount() {
  if (Date.now() - lookedAt < LOOK_AGAIN_MS) return
  lookedAt = Date.now()
  const response = await noted('signing')(`${SIGN_API}/v1/usage?start_time=${FIRST_DAY}`, {
    headers: { authorization: `Bearer ${signSpeakKey('public')}` },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: 'no-store',
  }).catch(() => undefined)
  const now = report.safeParse(await response?.json().catch(() => undefined))
  if (!now.success) {
    console.error(`sign-speak: couldn't read our own usage (${response?.status ?? 'no answer'})`)
    return
  }
  const { limit_seconds: limit, used_seconds: used } = now.data.quota.input_seconds
  left = {
    credits: CREDITS - now.data.data.reduce((sum, { credits = 0 }) => sum + credits, 0),
    seconds: limit === null ? Number.POSITIVE_INFINITY : limit - used,
  }
}

export const isKeptForJudges = (pool: Pool) =>
  pool === 'public' && (left.credits < KEPT_FOR_JUDGES.credits || left.seconds < KEPT_FOR_JUDGES.seconds)
