// Ways for two devices to reach each other. Mostly they go straight. When a network won't let them, Cloudflare passes the picture on, locked, so it can't see it.
import { Fault } from '@kakite/core/faults'
import { IceServers } from '@kakite/core/signing/contract'
import { PHONE } from '@kakite/core/signing/numbers'
import { z } from 'zod'
import { askedTooOften } from './asks.ts'
import { env } from './env.ts'
import { stoppedNow } from './limits.ts'
import { makeRoom } from './live-pass.ts'

const ANSWERS_WITHIN_MS = 5_000
/** The way round costs money after the first 1,000 GB in a month. Nobody needs this many in an hour. */
const WAYS_ROUND = { window: 3_600, max: 40 }
/** Free, and enough wherever the two can go straight. */
const STRAIGHT: IceServers = [{ urls: ['stun:stun.cloudflare.com:3478'] }]

/** Every look at the square makes one. */
const ROOMS = { window: 3_600, max: 60 }
export async function newRoomFor(person: string) {
  if (await askedTooOften(`room:${person}`, ROOMS)) throw new Fault('too-fast')
  return makeRoom()
}

/** Never stops anybody: without the way round, two devices on the same wifi still find each other. */
export async function waysThrough(person: string): Promise<IceServers> {
  const id = env.key('TURN_KEY_ID'),
    key = env.key('TURN_KEY_API_TOKEN')
  if (!id || !key || (await stoppedNow()).has('cloudflare') || (await askedTooOften(`way-round:${person}`, WAYS_ROUND)))
    return STRAIGHT
  try {
    const answer = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${id}/credentials/generate-ice-servers`, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ ttl: PHONE.wayLastsS }),
      signal: AbortSignal.timeout(ANSWERS_WITHIN_MS),
    })
    if (!answer.ok) throw Object.assign(new Error('Cloudflare said no'), { code: answer.status })
    return z.object({ iceServers: IceServers }).parse(await answer.json()).iceServers
  } catch (error) {
    console.error('no way round', error instanceof Error ? error.name : 'unknown')
    return STRAIGHT
  }
}
