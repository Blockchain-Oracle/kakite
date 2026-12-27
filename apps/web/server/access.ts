// Who is asking. No accounts: a visitor gets a pass in a cookie the first time they ask for something that costs.
import 'server-only'
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { visitorAddress } from './address'
import { setting } from './db'
import type { Pool, Who } from './ledger'

export const isLive = process.env.NODE_ENV === 'production'
/** Browsers only take a name that starts like this from this very host. A page on a neighbouring address can't put its own there, and be them. */
const COOKIE = isLive ? '__Host-visitor' : 'visitor'
const COOKIE_LIFE_S = 60 * 60 * 24 * 60

const digest = (value: string) => createHash('sha256').update(value).digest()
export const isSame = (a: string, b: string) => timingSafeEqual(digest(a), digest(b))

const matches = (secret: string | undefined, given: string | null) => Boolean(secret && given && isSame(given, secret))

/** For our own checks on the live server. */
export const hasProbeSecret = (request: Request) => matches(process.env.PROBE_TOKEN, request.headers.get('x-probe'))
export const isJudgeCode = (code: string) => matches(process.env.JUDGE_CODE, code)

// Made by the server itself the first time and kept on its own disk, so nobody has to look after it.
export const sign = (value: string) =>
  createHmac('sha256', setting('visitor-secret', () => randomBytes(32).toString('base64url'))).update(value).digest('base64url')

const isPool = (value: string | undefined): value is 'public' | 'judge' => value === 'public' || value === 'judge'

/** Not a login. It only says "the same person as before", and whether they came by the judges' link. */
export function makePass(pool: 'public' | 'judge') {
  const person = randomBytes(16).toString('base64url')
  const value = `${pool}.${person}`
  const cookie = [`${COOKIE}=${value}.${sign(value)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${COOKIE_LIFE_S}`]
  if (isLive) cookie.push('Secure')
  return { person, pool, cookie: cookie.join('; ') }
}

function readPass(request: Request) {
  const start = `${COOKIE}=`
  const [sent, ...others] = request.headers.get('cookie')?.split(/;\s*/).filter((one) => one.startsWith(start)) ?? []
  // Two of them, and nobody knows which is theirs.
  if (!sent || others.length > 0) return undefined
  const [pool, person, mark] = sent.slice(start.length).split('.')
  if (!isPool(pool) || !person || !mark || !isSame(mark, sign(`${pool}.${person}`))) return undefined
  return { person, pool }
}

/** One home has many IPv6 addresses but one network, so only that part counts. Kept only as a code nobody can turn back. */
const addressCode = (request: Request) => {
  const address = visitorAddress(request.headers) ?? 'unknown'
  const isIPv6 = address.includes(':') && !address.startsWith('::ffff:')
  return sign(`address ${isIPv6 ? networkOf(address) : address}`).slice(0, 22)
}

const networkOf = (address: string) => {
  const [start = '', end] = address.split('::')
  const first = start.split(':').filter(Boolean)
  const last = end?.split(':').filter(Boolean) ?? []
  const whole = end === undefined ? first : [...first, ...Array<string>(Math.max(0, 8 - first.length - last.length)).fill('0'), ...last]
  return whole.slice(0, 4).map((part) => Number.parseInt(part, 16).toString(16)).join(':')
}

/** Somebody else's page must not spend their signing or touch their apps, and a neighbouring address is somebody else too. Browsers say where a request comes from; pages can't change it. */
export const isFromElsewhere = (request: Request) => isLive && ['cross-site', 'same-site'].includes(request.headers.get('sec-fetch-site') ?? '')

export function whoIs(request: Request): { who: Who; cookie?: string } {
  const known = readPass(request)
  const { person, pool, cookie } = known ? { ...known, cookie: undefined } : makePass('public')
  const isOurs = !isLive || hasProbeSecret(request)
  return { who: { person, address: addressCode(request), pool: isOurs ? 'ours' : pool }, cookie }
}

export type { Pool, Who }
