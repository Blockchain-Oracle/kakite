// What matters of a call goes into the memory once it's over. If that can't be done then, it's tried again later, so a day
// without a connection costs nothing but time.
import { CALL_TOLD_FOR_DAYS, LEAST_FOR_NOTES_WORDS, MOST_CALLS_AT_ONCE, QUIET_ENDS_IT_MS } from '../constants/calls'
import { remember } from '../memory/api'
import { forgetFrom } from '../kept/store'
import { talkOf, wordsOfTheirs } from './said'
import { type KeptCall, keepCall, keptCall, keptCalls } from './store'

const DAY_MS = 86_400_000
/** One that was cut off by closing the page never said it was over. */
const isOver = ({ isOver: saidSo, at, seconds }: KeptCall, now: number) => saidSo || now > at + seconds * 1_000 + QUIET_ENDS_IT_MS
const isUntold = (call: KeptCall, now: number) => !call.isTold && !call.isWatched && isOver(call, now) && call.at > now - CALL_TOLD_FOR_DAYS * DAY_MS

type Telling = { mayRemember: (apps: readonly (string | undefined)[]) => boolean; base?: string }

async function tellOne(call: KeptCall, { mayRemember, base }: Telling) {
  const { id, at, said, about: { title, who = [], where } = {} } = call
  // Too short to say anything, or they don't want it: then that's settled as well.
  if (wordsOfTheirs(said) >= LEAST_FOR_NOTES_WORDS && mayRemember([where])) {
    await remember({ from: id, at, talk: { lines: talkOf(said), title, who: [...who] }, where, base })
  }
  // Its notes may have been written meanwhile. And if it was deleted, this goes as well.
  const now = await keptCall(id)
  if (now) await keepCall({ ...now, isTold: true })
  else await forgetFrom(id)
}

/** The calls the memory hasn't heard of yet, the newest first. Two windows never tell the same one. */
export const tellCalls = (telling: Telling) =>
  navigator.locks.request('calls-told', { ifAvailable: true }, async (lock) => {
    if (!lock) return
    const now = Date.now()
    const untold = (await keptCalls()).filter((call) => isUntold(call, now)).slice(0, MOST_CALLS_AT_ONCE)
    for (const call of untold) await tellOne(call, telling)
  })
