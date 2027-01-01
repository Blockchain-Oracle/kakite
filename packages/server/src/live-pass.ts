// A short pass that opens the live line for one person. The live program checks it by itself, without asking the web or the database.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { env } from './env.ts'

const LASTS_MS = 60_000
const SECRET_BYTES = 16

const sign = (words: string) => createHmac('sha256', env.liveSecret).update(words).digest('base64url')
const isSame = (right: string, given: string) => {
  const [a, b] = [Buffer.from(right), Buffer.from(given)]
  return a.length === b.length && timingSafeEqual(a, b)
}

export function makePass(person: string, now = Date.now()) {
  const words = `${person}.${now + LASTS_MS}`
  return `${words}.${sign(words)}`
}

/** The person it was made for, or nothing if it's old or somebody made it up. */
export function readPass(pass: string, now = Date.now()) {
  const [person, until, signed] = pass.split('.')
  if (!person || !until || !signed) return
  if (!isSame(sign(`${person}.${until}`), signed) || Number(until) < now) return
  return person
}

/** Where a phone and a computer meet. The mark says we made it, so the live program needs no list of them, and a phone may be there first. */
const markOf = (secret: string) => sign(`room.${secret}`).slice(0, 22)
export const makeRoom = (secret = randomBytes(SECRET_BYTES).toString('base64url')) => `${secret}.${markOf(secret)}`
export function isOurRoom(room: string) {
  const [secret, mark] = room.split('.')
  return Boolean(secret && mark && isSame(markOf(secret), mark))
}

/** Whoever was let in to a talk by link gets this from its owner, and nobody else has it. It's good as long as the link is. */
export const hearingPassOf = (code: string) => sign(`hears.${code}`).slice(0, 22)
export const isHearingPass = (code: string, pass: string) => isSame(hearingPassOf(code), pass)

/** Who somebody is in a talk by link. Their page keeps the secret, and everybody else only ever sees this. */
export const guestOf = (code: string, secret: string) => sign(`guest.${code}.${secret}`).slice(0, 22)
