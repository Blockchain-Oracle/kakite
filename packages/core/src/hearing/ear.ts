// Whoever writes down what's said aloud. They're all the same from outside: drafts while somebody talks, and then the sentence.
import { Fault } from '../faults.ts'

export type Hearing = { /** Drafts of the same sentence have the same name. */ id: string; words: string; isFinal: boolean }
export type EarOptions = {
  track: MediaStreamTrack
  /** What they speak: "en", or "es-MX". */
  language: string
  hears: (it: Hearing) => void
  /** There's a voice, or it stopped. The words come later. */
  sound: (is: boolean) => void
  /** It can't hear right now. After "mic-off", "cant-hear" and "cant-hear-that" it has stopped trying. */
  lost: (why: Fault) => void
  back: () => void
}
export type Ear = { /** A new start, after the voice of this device was heard. */ again: () => void; close: () => void }

/** Who gets to hear it, when a browser does it itself. Said before the first talk. */
export type Maker = 'Google' | 'Apple' | 'Microsoft'
export const isPhone = () => /Android|iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
export const isSafari = () => /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Android/.test(navigator.userAgent)
export const makerHere = (): Maker => (isSafari() ? 'Apple' : /Edg\//.test(navigator.userAgent) ? 'Microsoft' : 'Google')
