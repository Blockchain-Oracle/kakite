// Does Kakite answer? Asked every minute from outside our own server, so it's noticed when the whole server is gone, too.
// One email when it's down, one when it's back. It knows nothing about anybody.

/** `told`: they've heard that it's down. `backAt`: it answers again, and they haven't heard that yet. */
type Down = { since: string; told?: true; backAt?: string }
type Env = {
  /** What's down now, by its address. */
  DOWN: {
    get(key: string, as: 'json'): Promise<Down | null>
    put(key: string, words: string): Promise<void>
    delete(key: string): Promise<void>
  }
  LOOKS_AT: string
  FROM: string
  MAILS: string
  /** Secrets, put in with `wrangler secret put`: who hears about it, and the key for sending. */
  TELLS: string
  RESEND_API_KEY: string
}

const ANSWERS_WITHIN_MS = 10_000
/** One lost answer isn't trouble. A new version takes a few seconds to start, too. */
const TRIES = 3,
  TRY_AGAIN_MS = 8_000,
  MINUTE_MS = 60_000

/** It says itself that it's well. A page that something else puts in its place doesn't. */
async function answersOnce(address: string) {
  try {
    const answer = await fetch(address, {
      headers: { 'user-agent': 'kakite-watch' },
      redirect: 'manual',
      signal: AbortSignal.timeout(ANSWERS_WITHIN_MS),
    })
    return answer.ok && ((await answer.json()) as { well?: unknown }).well === true
  } catch {
    return false
  }
}
async function answers(address: string) {
  for (let i = 1; ; i += 1) {
    if (await answersOnce(address)) return true
    if (i === TRIES) return false
    await new Promise((done) => {
      setTimeout(done, TRY_AGAIN_MS)
    })
  }
}

/** `once`: when it did go out and only the answer was lost, the same one again goes nowhere. */
async function tell({ MAILS, FROM, TELLS, RESEND_API_KEY }: Env, once: string, subject: string, text: string) {
  const sent = await fetch(MAILS, {
    method: 'POST',
    headers: { authorization: `Bearer ${RESEND_API_KEY}`, 'content-type': 'application/json', 'idempotency-key': once },
    body: JSON.stringify({ from: FROM, to: TELLS.split(',').map((one) => one.trim()), subject, text }),
    signal: AbortSignal.timeout(ANSWERS_WITHIN_MS),
  })
  if (!sent.ok) throw new Error(`the email didn’t go out (${sent.status})`)
}

const awayFor = (ms: number) => {
  const minutes = Math.round(ms / MINUTE_MS)
  return minutes < 2 ? 'a minute' : `${minutes} minutes`
}

/** What happened is written down first, and then it's told. So when an email fails, the next minute tries again, also when it's all over by then. */
async function look(address: string, env: Env) {
  const [works, was] = await Promise.all([answers(address), env.DOWN.get(address, 'json')])
  if (works && !was) return
  const { backAt, ...before } = was ?? { since: new Date().toISOString() },
    now: Down = works ? { ...before, backAt: backAt ?? new Date().toISOString() } : before
  const write = () => env.DOWN.put(address, JSON.stringify(now))
  if (!was || was.backAt !== now.backAt) await write()
  if (!now.told) {
    await tell(
      env,
      `${address} down ${now.since}`,
      'Kakite doesn’t answer',
      `${address} hasn’t answered for a minute or two. You’ll hear from me again when it’s back.`,
    )
    now.told = true
    await write()
  }
  if (!now.backAt) return
  await tell(
    env,
    `${address} back ${now.since}`,
    'Kakite is back',
    `${address} answers again. It was away for about ${awayFor(Date.parse(now.backAt) - Date.parse(now.since))}.`,
  )
  await env.DOWN.delete(address)
}

export default {
  async scheduled(_: unknown, env: Env) {
    const all = await Promise.allSettled(
        env.LOOKS_AT.split(/\s+/)
          .filter(Boolean)
          .map((address) => look(address, env)),
      ),
      broke = all.find((one) => one.status === 'rejected')
    if (broke) throw broke.reason
  },
}
