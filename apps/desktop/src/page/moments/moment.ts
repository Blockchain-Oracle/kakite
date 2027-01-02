// One moment of the prototype, in our own app: the facts it needs, and what happens then. It has the prototype's name for it.
import type { ALibrary } from './outside/form.ts'
import type { Told } from '../../contract.ts'
import type { Facts } from './outside/facts.ts'
import type { HandsAre } from './outside/hands.ts'
import type { Talks } from './outside/people.ts'

/** What can be done from outside once the page is there. Each waits until it really happened, or fails loudly. */
export type Outside = {
  /** The main program says something. */
  tell: <Name extends keyof Told>(name: Name, what: Told[Name]) => void
  hands: (are: HandsAre) => void
  /** Somebody near the microphone says this. It's over when they've said it. */
  talks: (words: string, how?: Talks) => Promise<void>
  /** So much noise that nothing can be understood. */
  loud: (is: boolean) => void
  /** Something of theirs changed at the server, and every open page hears of it. */
  comes: (change: Partial<Facts>) => void
  /** Their hands go up, sign this, and come down again. `again`: what the same film says when it's read a second time. */
  signs: (words: string, again?: string) => Promise<void>
  /** So much time goes by. */
  passes: (ms: number) => void
  /** It goes by, and what waited for something in it happens now. */
  waits: (ms: number) => void
  /** The computer sleeps, or somebody locks it, and wakes it up again. */
  sleeps: (how?: { isLocked?: boolean }) => void
  press: (words: string) => Promise<void>
  type: (words: string) => Promise<void>
  /** Waits until these words can be seen. */
  sees: (words: string) => Promise<void>
}
export type Moment = {
  /** Where the window is. Without it: the place in the address. */
  path?: string
  facts?: Partial<Facts>
  /** What stands in the app they're in, where that matters: one for each paragraph. `selected` is one of them, or a part of it. */
  behind?: {
    name: string
    says: string[]
    selected?: string | undefined
    /** At the right of the screen, where whoever signs would stand otherwise. */ isRight?: boolean
    /** They write to somebody there, and this lies in the box. */ box?: string
    /** What Kakite asks about by itself, and draws its line under. */ about?: string
    /** A page to fill in, and then nothing else of this. */ form?: ALibrary
  }
  /** In Kakite's own window, or on the web page. */
  window?: (it: Outside) => Promise<void> | void
  /** At the notch, over somebody else's app: Kakite's window isn't there. On the web that's the same page. */
  notch?: (it: Outside) => Promise<void> | void
}
/** Everything of one step. The keys are the prototype's own. */
export type Moments = Record<string, Moment>

/** `mac.home.light.12-rings`, as in the prototype. The place and the moment can be missing. */
export function readAddress(hash: string) {
  const [on = 'mac', place = 'home', light = 'light', name = ''] = hash.replace(/^#/, '').split('.')
  return { on: on === 'web' ? 'web' : 'mac', place, light: light === 'dark' ? 'dark' : 'light', name } as const
}
export type Address = ReturnType<typeof readAddress>

const steps = import.meta.glob<{ default: Moments }>('./list/*.ts')
/** All that we have, by the prototype's names. */
export async function everyMoment() {
  const all: Record<string, Moment> = {}
  for (const [file, load] of Object.entries(steps)) {
    const step = /([^/]+)\.ts$/.exec(file)![1]!
    for (const [key, moment] of Object.entries((await load()).default)) all[`${step}-${key}`] = moment
  }
  return all
}
