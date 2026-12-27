// Whether the two companies we lean on are answering. Known from our own calls to them, so nothing is asked just to find out.
import 'server-only'
import * as z from 'zod'
import type { RunningNow } from '@app/core/signing/contract'

type Company = 'signing' | 'writing'
type Fetch = typeof fetch

/** One failure can be bad luck. */
const DOWN_AFTER = 2
/** With no news for this long, we don't know any more, and don't pretend to. */
const NEWS_LASTS_MS = 30 * 60_000

const OUT_OF_CREDIT = new Set(['insufficient_quota', 'credit_balance_exhausted', 'billing_hard_limit_reached', 'insufficient_credits', 'account_suspended', 'quota_exceeded'])
const refusal = z.object({ error: z.object({ code: z.string().nullish() }) })

const news: Record<Company, { failed: number; isOutOfCredit: boolean; at: number }> = {
  signing: { failed: 0, isOutOfCredit: false, at: 0 },
  writing: { failed: 0, isOutOfCredit: false, at: 0 },
}
const went = (company: Company, how: 'well' | 'wrong' | 'no credit') => {
  news[company] = { failed: how === 'well' ? 0 : news[company].failed + 1, isOutOfCredit: how === 'no credit', at: Date.now() }
}

const isOutOfCredit = async (response: Response) => {
  if (response.status !== 402 && response.status !== 429) return false
  const code = refusal.safeParse(await response.clone().json().catch(() => null)).data?.error.code
  return code != null && OUT_OF_CREDIT.has(code)
}

/** The same as `fetch`, and it takes note of whether they answered. A refusal over what we sent is an answer too. */
export const noted = (company: Company): Fetch => async (address, init) => {
  const response = await fetch(address, init).catch((cause: unknown) => {
    // We hung up ourselves.
    if (!(cause instanceof DOMException && cause.name === 'AbortError')) went(company, 'wrong')
    throw cause
  })
  went(company, response.status >= 500 ? 'wrong' : (await isOutOfCredit(response)) ? 'no credit' : 'well')
  return response
}

/** Without credit it stays down until something works again. Every sentence still tries. */
const isDown = (company: Company) => {
  const { failed, isOutOfCredit: isBroke, at } = news[company]
  return isBroke || (failed >= DOWN_AFTER && Date.now() - at < NEWS_LASTS_MS)
}

/** Right after our server starts nothing has been asked of them, and then it isn't "working" but "not checked yet". */
const howIs = (company: Company) => (isDown(company) ? 'down' : news[company].at === 0 ? 'unknown' : 'up')

export const runningNow = (isUsedUp: boolean): RunningNow => {
  const signing = howIs('signing')
  return { signing: signing !== 'down' && isUsedUp ? 'used' : signing, writing: howIs('writing') }
}
