// Does each service work right now? Asked from the service itself, with a call that costs nothing. Never guessed from our own numbers.
import { MICROS_IN_A_DOLLAR, SERVICES, type Service } from '@kakite/core/limits'
import { env } from './env.ts'
import { secondsLeft } from './sign-speak.ts'

const ANSWERS_WITHIN_MS = 8_000
/** Opening the page again doesn't ask everybody again. */
const ASK_AGAIN_AFTER_MS = 60_000

export type Health = { works: boolean; says: string; /** How much is left, when it says so: seconds of signing, or millionths of a dollar. */ left?: number }
type Asking = { headers: Record<string, string>; body?: object }
type Check = { needs: string[]; ask: (key: (name: string) => string) => Promise<Health> }

const fine = (says = 'It answers', left?: number): Health => ({ works: true, says, ...(left !== undefined && { left }) })
const wrong = (says: string, left?: number): Health => ({ works: false, says, ...(left !== undefined && { left }) })
const basic = (user: string, password: string) => `Basic ${btoa(`${user}:${password}`)}`

async function call<T>(url: string, { headers, body }: Asking) {
  const answer = await fetch(url, { headers: { ...headers, ...(body && { 'content-type': 'application/json' }) }, ...(body && { method: 'POST', body: JSON.stringify(body) }), signal: AbortSignal.timeout(ANSWERS_WITHIN_MS) })
  if (!answer.ok) throw new Error(`It said no (${answer.status})`)
  return (await answer.json()) as T
}

const CHECKS: Record<Service, Check> = {
  'sign-speak': {
    needs: ['SIGN_SPEAK_KEY_PUBLIC'],
    // Its own count, with everything else that uses the same account in it. Ours only knows about Kakite.
    async ask() {
      const left = await secondsLeft()
      return left === undefined ? fine() : left > 0 ? fine(`${(left / 3_600).toFixed(1)} hours of signing left, it says`, left) : wrong('No hours of signing left', 0)
    },
  },
  openai: {
    needs: ['OPENAI_API_KEY'],
    ask: async (key) => { await call('https://api.openai.com/v1/models', { headers: { authorization: `Bearer ${key('OPENAI_API_KEY')}` } }); return fine() },
  },
  elevenlabs: {
    needs: ['ELEVENLABS_API_KEY'],
    async ask(key) {
      type Plan = { status: string; character_count: number; character_limit: number }
      const plan = await call<Plan>('https://api.elevenlabs.io/v1/user/subscription', { headers: { 'xi-api-key': key('ELEVENLABS_API_KEY') } })
      // It still answers when a bill isn't paid, and then refuses to speak.
      if (!['active', 'trialing'].includes(plan.status)) return wrong('A bill isn’t paid, so it won’t speak')
      return fine(`${(plan.character_limit - plan.character_count).toLocaleString('en')} letters left to say`)
    },
  },
  composio: {
    needs: ['COMPOSIO_API_KEY'],
    ask: async (key) => { await call('https://backend.composio.dev/api/v3/toolkits?limit=1', { headers: { 'x-api-key': key('COMPOSIO_API_KEY') } }); return fine() },
  },
  cloudflare: {
    needs: ['TURN_KEY_ID', 'TURN_KEY_API_TOKEN'],
    ask: async (key) => { await call(`https://rtc.live.cloudflare.com/v1/turn/keys/${key('TURN_KEY_ID')}/credentials/generate-ice-servers`, { headers: { authorization: `Bearer ${key('TURN_KEY_API_TOKEN')}` }, body: { ttl: 60 } }); return fine() },
  },
  twilio: {
    needs: ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN'],
    async ask(key) {
      const account = key('TWILIO_ACCOUNT_SID')
      const { balance, currency } = await call<{ balance: string; currency: string }>(`https://api.twilio.com/2010-04-01/Accounts/${account}/Balance.json`, { headers: { authorization: basic(account, key('TWILIO_AUTH_TOKEN')) } })
      return Number(balance) > 0 ? fine(`${Number(balance).toFixed(2)} ${currency} left`, Number(balance) * MICROS_IN_A_DOLLAR) : wrong('There’s no money left on it', 0)
    },
  },
  recall: {
    needs: ['RECALL_API_KEY', 'RECALL_REGION'],
    ask: async (key) => { await call(`https://${key('RECALL_REGION')}.recall.ai/api/v1/bot/`, { headers: { authorization: `Token ${key('RECALL_API_KEY')}` } }); return fine() },
  },
  resend: {
    needs: ['RESEND_API_KEY'],
    async ask(key) {
      const { data } = await call<{ data: { name: string; status: string }[] }>('https://api.resend.com/domains', { headers: { authorization: `Bearer ${key('RESEND_API_KEY')}` } })
      const ours = env.from.split('@')[1]?.replace('>', '')
      return data.some(({ name, status }) => name === ours && status === 'verified') ? fine() : wrong(`${ours} isn’t set up for sending yet`)
    },
  },
}

const ORDER = Object.keys(SERVICES) as Service[]
const last = new Map<Service, { at: number; found: Promise<Health> }>()

async function askOne(service: Service): Promise<Health> {
  const { needs, ask } = CHECKS[service]
  if (needs.some((name) => !env.key(name))) return wrong('No key yet')
  try {
    return await ask((name) => env.key(name) ?? '')
  } catch (error) {
    return wrong(error instanceof Error && error.message.startsWith('It said no') ? error.message : 'No answer')
  }
}

export function serviceNow(service: Service) {
  const had = last.get(service)
  if (had && Date.now() - had.at < ASK_AGAIN_AFTER_MS) return had.found
  const found = askOne(service)
  last.set(service, { at: Date.now(), found })
  return found
}
export const servicesNow = async () => Object.fromEntries(await Promise.all(ORDER.map(async (service) => [service, await serviceNow(service)] as const))) as Record<Service, Health>
