// Calls, kept on this device like everything they signed, and nowhere else.
import type { SoundFrom } from '../constants/calls'
import { answerOf, calls, changed, forgetFrom } from '../kept/store'
import type { CallAbout } from './about'
import type { Notes } from './contract'
import type { Said } from './said'

export type KeptCall = {
  id: string
  at: number
  seconds: number
  from: SoundFrom
  said: readonly Said[]
  notes?: Notes
  /** What their calendar called it, and who was in it. */
  about?: CallAbout
  /** Captions of a video. They asked for its words to be kept. */
  isWatched?: boolean
  /** What matters of it is in the memory, or they didn't want that. */
  isTold?: boolean
  /** False when the page was closed in the middle. */
  isOver: boolean
}

/** Newest first. */
export const keptCalls = async () => {
  const all: KeptCall[] = await answerOf((await calls('readonly')).getAll())
  return all.toSorted((one, other) => other.at - one.at)
}

export async function keepCall(call: KeptCall) {
  await answerOf((await calls('readwrite')).put(call))
  changed()
}

export const keptCall = async (id: string): Promise<KeptCall | undefined> => answerOf((await calls('readonly')).get(id))
/** One that was deleted in the meantime stays deleted, and what else is known of it stays with it. */
export async function updateCall(call: KeptCall) {
  const before = await keptCall(call.id)
  if (before) await keepCall({ ...before, ...call })
}

export async function removeCall(id: string) {
  await answerOf((await calls('readwrite')).delete(id))
  const gone = await forgetFrom(id)
  changed()
  return gone
}

export async function removeAllCalls() {
  await answerOf((await calls('readwrite')).clear())
  changed()
}
