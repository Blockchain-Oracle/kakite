// What a sentence can be about: everything that lies there at the moment the hands go up. It's handed in whole, so the path looks nothing up.
import type { Mine } from '../apps/pages.ts'
import type { AppRef, DeviceNow } from '../apps/reach.ts'
import type { Danger } from '../help/danger.ts'
import type { ToDo } from '../deeds/deed.ts'
import type { Person } from '../memory/keeping.ts'
import type { Told } from '../memory/told.ts'
import type { Known, Now } from '../now/now.ts'
import type { Which } from './order-in.ts'

/** To the people, or to Kakite. It's settled when the camera opens, and never guessed from the words (rule 78). */
export type Sentence = { words: string; to: 'people' | 'kakite' }

/** Something that goes on, or was just done. What can be done with it stands there, so nobody has to know what kind it is. */
export type Running = {
  id: string
  /** `round`: several people were asked the same, and not all of them have answered. */
  is: 'signer' | 'job' | 'deed' | 'text' | 'due' | 'round'
  at: number
  /** Words that mean this one: "pasta", "timer". */ called?: string[]
  /** What they said to begin it. */ asked?: string
  /** `tell`: it's still at it, and can say how far it is. */
  can: ('stop' | 'undo' | 'again' | 'slower' | 'back' | 'tell')[]
}
export type Question = {
  id: string
  /** `words`: whatever they say is the answer. */ wants: 'yes' | 'one' | 'words'
  choices?: string[]
  /** Somebody who can think asked it, and can make sense of any answer. */ isFromAi?: boolean
}
export type Here = {
  now: Pick<Now, 'front' | 'password' | 'online'>
  /** Somebody hears what Kakite says: the people in the room, or in the meeting. */ isHeard: boolean
  device: DeviceNow
  /** What's installed, or what they connected. Nobody writes these down in the code. */ apps: Known<AppRef[]>
  /** Who they are in the apps they connected. */ mine?: readonly Mine[]
  at: number
  zone: string
  running: Running[]
  question?: Question | undefined
  card?: { id: string; to: string[] } | undefined
  /** They're in a box in another app, and something may be written in it. `isOurs`: Kakite wrote there a moment ago. */
  box?: { isOurs: boolean } | undefined
  /** The last text Kakite wrote, while it still lies there. */ made?: { id: string } | undefined
  /** A picture, a letter or a table Kakite made lies in front of them, so that's what “it” is. */ file?:
    | string
    | undefined
  /** Somebody's letter lies open, and what they sign is their answer to it. */ answers?: boolean | undefined
  /** What people wrote lies there in a list, so a name is one of those. */ letters?: boolean | undefined
  taught: { id: string; name: string }[]
  /** Whom it remembers, by what they're called. */ knows: string[]
  /** Everybody they write to, or told it about. */ people?: readonly Person[]
  /** A box that looks for something as they type. */ finds?: { id: string } | undefined
}
/** It's an order, and it can't be done from here. `to`: a page they can open themselves. */
type NotHere = { is: 'not-here'; it: ToDo; to?: string; onTheMac?: true }
export type Order = { is: 'deed'; it: ToDo } | NotHere
export type Taken =
  | { is: 'danger'; danger: Danger }
  /** Kakite keeps no password. `isBox`: they're in a box for one. */
  | { is: 'refused'; isBox?: true }
  /** There's one in what they want told to somebody, and a rule doesn't know whom. It's written for them, and no note is made of it. */
  | { is: 'letter' }
  | { is: 'said'; words: string }
  /** Nobody can hear it. It stands there to show or copy, and it's never an order. */
  | { is: 'stands'; words: string }
  | { is: 'running'; id: string; does: Running['can'][number] }
  /** They ask how far it is, or want the same once more while it's still at it. `all`: several go on, and they asked about all of them. */
  | { is: 'goes-on'; id: string; why: 'how far' | 'twice' | 'all' }
  /** There was nothing to stop, to undo or to tell about. */
  | { is: 'nothing-runs'; wanted: 'stop' | 'undo' | 'how far' }
  /** `with`: yes or no, which of the choices, or their words. */
  | { is: 'answered'; id: string; with: string | number | boolean }
  /** `nod`: it sounds like a yes and isn't one, so it says how it goes. */
  | { is: 'card'; id: string; does: 'send' | 'back' | 'drop' | 'nod' }
  | { is: 'card'; id: string; does: 'to'; not: string; but: string }
  /** `write`: exactly as they said it. Nobody reads it, and it's kept nowhere. */
  | { is: 'box'; does: 'send' | 'write' }
  | { is: 'made'; id: string; does: 'back' }
  /** It's about this, but somebody has to write: one call. */
  | { is: 'rewrite'; id: string; how: string }
  | { is: 'taught'; id: string }
  | { is: 'memory'; told: Told }
  | { is: 'deed'; it: ToDo }
  /** Several orders in one sentence, and a rule is sure of each. `words`: what they said for it. */
  | { is: 'several'; all: { words: string; way: Order }[] }
  /** It's an order, and two things could be meant. */
  | { is: 'asks'; it: ToDo; which: Which }
  | NotHere
  | { is: 'finds'; id: string; words: string }
  /** No rule is sure. */
  | { is: 'ai'; words: string }
export type Taker = (sentence: Sentence, here: Here) => Taken | undefined
/** What they say may be for somebody. */
export const isInBox = ({ now: { front }, answers }: Pick<Here, 'now' | 'answers'>) =>
  answers === true || (front !== 'unknown' && front.box === 'text')
