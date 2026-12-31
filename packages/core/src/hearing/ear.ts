// Whoever writes down what's said aloud. They're all the same from outside: drafts while somebody talks, and then the sentence.
import { Fault } from '../faults.ts'
import type { Unsure } from './sure.ts'

export type Hearing = {
  /** Drafts of the same sentence have the same name. */ id: string
  words: string
  isFinal: boolean
  /** What whoever heard it isn't sure of. */ unsure?: Unsure[]
  /** It gave this, and took it back. */ isUnclear?: boolean
  /** What this one speaks, when each of them can speak another language. */ language?: string
}
export type EarOptions = {
  /** Nothing, when it isn't this page that hears. */
  track: MediaStreamTrack | undefined
  /** What they speak: "en", or "es-MX". */
  language: string
  hears: (it: Hearing) => void
  /** There's a voice, or it stopped. The words come later. */
  sound: (is: boolean) => void
  /** It can't hear right now. After "mic-off", "cant-hear" and "cant-hear-that" it has stopped trying. */
  lost: (why: Fault) => void
  back: () => void
  /** This language comes from the internet first: how much of it is here, from 0 to 1. Nothing, once it is. */
  getting?: (part: number | undefined) => void
}
export type Ear = {
  /** A word is written down this long after it was said. */ lateMs: number
  /** A new start, after the voice of this device was heard. */ again: () => void
  close: () => void
}

/** Who gets to hear it, when a browser does it itself. Said before the first talk. */
export type Maker = 'Google' | 'Apple' | 'Microsoft'
export const isPhone = () =>
  /Android|iPhone|iPad/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
export const isSafari = () =>
  /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Android/.test(navigator.userAgent)
/** Nothing: it isn't made from Chrome. */
const chrome = () => Number(/Chrome\/(\d+)/.exec(navigator.userAgent)?.[1]) || undefined
/** Any sound of ours can be given to it, not only the microphone. An older one takes the microphone instead, and never says so. */
export const hearsAnySound = () => !isPhone() && (chrome() ?? 0) >= 135
/** On Android the browser's own hearing and a page's microphone could only share it from here on. Before that one of them gets silence, and isn't told. */
const SHARED = { chrome: 160, android: 13 }
type Details = { userAgentData?: { getHighEntropyValues: (of: string[]) => Promise<{ platformVersion?: string }> } }
export async function sharesMic() {
  if (!/Android/.test(navigator.userAgent)) return true
  if ((chrome() ?? 0) < SHARED.chrome) return false
  const its = await (navigator as Details).userAgentData
      ?.getHighEntropyValues(['platformVersion'])
      .catch(() => undefined),
    version = Number(its?.platformVersion?.split('.')[0])
  return !version || version >= SHARED.android
}
export const makerHere = (): Maker =>
  isSafari() ? 'Apple' : /Edg\//.test(navigator.userAgent) ? 'Microsoft' : 'Google'
