// What Kakite uses that costs money or runs out, and how much of it one person gets. The numbers can be changed live on Abu's page.
export const SERVICES = {
  'sign-speak': 'Sign-Speak',
  openai: 'OpenAI',
  composio: 'Composio',
  cloudflare: 'Cloudflare',
  twilio: 'Twilio',
  recall: 'Recall.ai',
  resend: 'Resend',
} as const
export type Service = keyof typeof SERVICES
export const isService = (word: unknown): word is Service => typeof word === 'string' && word in SERVICES

/** What one person can use up in a day. Signing, speaking and calls are counted in seconds, thinking in millionths of a dollar. */
export type Use = 'signing' | 'speaking' | 'thinking' | 'calls'
export const SERVICE_OF: Record<Use, Service> = {
  signing: 'sign-speak',
  speaking: 'sign-speak',
  thinking: 'openai',
  calls: 'twilio',
}

const HOUR = 3_600
export const MICROS_IN_A_DOLLAR = 1_000_000

/** Name of each limit, what it starts at, and what it counts. */
export const LIMITS = {
  'signing-a-day': { starts: HOUR, counts: 'seconds', says: 'Signing for each person, a day' },
  'signing-a-day-guest': { starts: HOUR / 4, counts: 'seconds', says: 'Signing for a guest, a day' },
  'signing-when-short': {
    starts: 20 * 60,
    counts: 'seconds',
    says: 'Signing for each person, when hours are running out',
  },
  'speaking-a-day': { starts: 10 * 60, counts: 'seconds', says: 'Voice messages for each person, a day' },
  'speaking-a-day-guest': { starts: 2 * 60, counts: 'seconds', says: 'Voice messages for a guest, a day' },
  'speaking-a-day-guests': { starts: HOUR, counts: 'seconds', says: 'Voice messages for all guests together, a day' },
  'thinking-a-day': { starts: 5 * MICROS_IN_A_DOLLAR, counts: 'dollars', says: 'Thinking for each person, a day' },
  'thinking-a-day-guest': { starts: MICROS_IN_A_DOLLAR, counts: 'dollars', says: 'Thinking for a guest, a day' },
  'thinking-a-day-guests': {
    starts: 25 * MICROS_IN_A_DOLLAR,
    counts: 'dollars',
    says: 'Thinking for all guests together, a day',
  },
  'calls-a-day': { starts: HOUR / 2, counts: 'seconds', says: 'Phone calls for each person, a day' },
  'calls-a-day-guest': { starts: 5 * 60, counts: 'seconds', says: 'Phone calls for a guest, a day' },
  'calls-a-day-guests': { starts: HOUR, counts: 'seconds', says: 'Phone calls for all guests together, a day' },
  'signing-hours': { starts: 10 * HOUR, counts: 'seconds', says: 'Signing for everybody, in 30 days' },
  'signing-hours-tests': { starts: 3 * HOUR, counts: 'seconds', says: 'Signing for our own tests, in 30 days' },
  'signing-short-at': { starts: 3 * HOUR, counts: 'seconds', says: 'Hours are running out when this much is left' },
  /** OpenAI doesn't say what's left. So whoever runs Kakite types here what was there, each time they put money in, and it counts down from then. Nothing typed, nothing told. */
  'openai-put-in': { starts: 0, counts: 'dollars', says: 'What there is at OpenAI, typed each time you put money in' },
  'signing-places': { starts: 2, counts: 'places', says: 'Live signing at the same time' },
} as const satisfies Record<string, { starts: number; counts: 'seconds' | 'dollars' | 'places'; says: string }>
export type Limit = keyof typeof LIMITS
export const isLimit = (word: unknown): word is Limit => typeof word === 'string' && word in LIMITS

/** What works for a guest before Kakite asks who they are. Abu's number. */
export const FREE_BEFORE_SIGN_IN = 3
/** What a guest made stays this long after they were last here. The sign-in page promises it. */
export const GUEST_STAYS_DAYS = 7
