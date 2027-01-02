// What's done in the app a meeting is in: its window moves over, and its own microphone button is read, and pressed when they say so. Nothing else in there is looked at.
import { randomUUID } from 'node:crypto'
import type { Beside } from '@kakite/core/device/device'
import { callAt } from '@kakite/core/now/call'
import { SIGNER_LANE } from '@kakite/core/talk/who-stands-where'
import { isMutedBy, SAYS_MUTED, SAYS_OPEN } from '@kakite/core/talk/ways/muted'
import { makeRoom, muteButton, openPages, unmute, windowsBefore, type MuteAsked } from '../mac.ts'
import { callNow } from '../signals/sounds.ts'

/* ---------- its window ---------- */

/** The one that was moved, and it goes back there. */
let moved: string | undefined
export async function besideCall(): Promise<Beside> {
  const call = callNow()
  return call ? makeRoom({ app: call.id, lane: SIGNER_LANE, which: '', isTry: true }) : 'here'
}
export async function makesRoom(is: boolean) {
  if (!is) {
    const which = moved
    moved = undefined
    if (which) await windowsBefore(which)
    return
  }
  const call = callNow()
  if (!call || moved) return
  const which = randomUUID()
  moved = which
  const how = await makeRoom({ app: call.id, lane: SIGNER_LANE, which, isTry: false })
  if (how !== 'moves' && moved === which) moved = undefined
}

/* ---------- its microphone button ---------- */

/** In a browser only the page the meeting is in counts. Is that one behind another tab, nobody can see its button. */
async function asks(): Promise<MuteAsked | undefined> {
  const call = callNow()
  if (!call) return undefined
  const words = { app: call.id, muted: SAYS_MUTED, open: SAYS_OPEN },
    pages = await openPages(call.id)
  if (!pages) return words
  const page = pages.find((one) => callAt({ ...one, isInFront: true }))?.address
  return page ? { ...words, page: page.split(/[?#]/)[0]! } : undefined
}
export async function isMuted() {
  const asked = await asks(),
    its = asked && (await muteButton(asked))
  return its ? isMutedBy(its) : undefined
}
/** Says if they can be heard now. */
export async function unmutes() {
  const asked = await asks(),
    its = asked && (await unmute(asked))
  return its ? isMutedBy(its) === false : false
}
