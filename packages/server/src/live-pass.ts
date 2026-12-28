// A short pass that opens the live line for one person. The live program checks it by itself, without asking the web or the database.
import { createHmac, timingSafeEqual } from 'node:crypto'
import { env } from './env.ts'

const LASTS_MS = 60_000

const sign = (words: string) => createHmac('sha256', env.liveSecret).update(words).digest('base64url')

export function makePass(person: string, now = Date.now()) {
  const words = `${person}.${now + LASTS_MS}`
  return `${words}.${sign(words)}`
}

/** The person it was made for, or nothing if it's old or somebody made it up. */
export function readPass(pass: string, now = Date.now()) {
  const [person, until, signed] = pass.split('.')
  if (!person || !until || !signed) return
  const right = Buffer.from(sign(`${person}.${until}`)), given = Buffer.from(signed)
  if (right.length !== given.length || !timingSafeEqual(right, given) || Number(until) < now) return
  return person
}
