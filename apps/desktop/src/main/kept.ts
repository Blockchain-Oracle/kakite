// The little this Mac remembers about itself. What belongs to a person is on our server, and in the pages' own store.
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { CallWays, Key, PlayWays } from '@kakite/core/device/device'
import type { KnownHere } from '@kakite/core/device/known-here'
import { app } from 'electron'
import { USUAL_SEES, type Sees } from './never.ts'

/** ⌥ and Space. */
const FIRST_KEY: Key = { code: 49, with: 2048 }

type Kept = {
  key: Key
  /** They want Kakite to write in their apps. Until then the Mac isn't even asked. */
  types: boolean
  /** Another app that opened with the same key, and how often. Once can be chance. */
  also?: { app: string; times: number } | undefined
  /** They know that, and keep it. */
  keepsKey?: boolean | undefined
  /** How far from the middle they pushed the shape. */
  aside: number
  /** Only the menu can clear this. A quiet call may still be sharing. */
  sharing?: boolean
  /** The Kakite that ran here last, and the one whose news they haven't seen yet. */
  version?: string | undefined
  tells?: string | undefined
  /** It starts again by itself, for a new version. */
  opensQuietly?: boolean | undefined
  /** What it may look at when they sign about their screen. */
  sees: Sees
  /** What it does in a call. Nothing of a call itself is ever here. */
  calls: CallWays
  /** Playback choices only. Active sessions never survive a restart. */
  plays: PlayWays
  /** The microphone that apps used before a call. It's put back after it, also when Kakite broke in the middle. */
  usedBefore?: string | undefined
  /** The browser they named the last time, for when more than one is open. */
  browser?: string | undefined
  /** How things work here: where somebody is signed in, and in which browser. */
  knownHere?: KnownHere[] | undefined
  /** Where the files lie that they opened from Kakite, and what was in them. The second time it's the same one, with what they changed in it. `ino` and `born` are how the Mac itself tells one file from another of the same name. */
  files?: Record<string, { path: string; was: string; ino?: number; born?: number }> | undefined
  /** The Mac asked them once if Kakite may look on their desktop, in their documents and in their downloads. */
  looksInFiles?: boolean | undefined
}

const file = () => join(app.getPath('userData'), 'this-mac.json')
let now: Kept | undefined

function saved(): Kept {
  const usual: Kept = {
    key: FIRST_KEY,
    types: false,
    aside: 0,
    sees: USUAL_SEES,
    calls: { away: [] },
    plays: { away: [] },
  }
  try {
    return { ...usual, ...JSON.parse(readFileSync(file(), 'utf8')) }
  } catch {
    return usual
  }
}
export const kept = () => (now ??= saved())
export function keep(change: Partial<Kept>) {
  now = { ...kept(), ...change }
  // Beside it first, so losing power halfway never leaves half a file. With a full disk it holds until Kakite is closed, and Kakite still starts.
  try {
    writeFileSync(`${file()}.new`, JSON.stringify(now))
    renameSync(`${file()}.new`, file())
  } catch (error) {
    console.error('couldn’t keep it:', error)
  }
}
