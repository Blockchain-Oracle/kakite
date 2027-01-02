// One thing Kakite can do. The same entry makes the button, the rule for a sentence, and the tool for the AI.
import type { z } from 'zod'
import type { Holds } from './pressing.ts'
import type { Change } from '../kept/thing.ts'

/** Whole sentences that mean exactly this. (a|b) is one of them, [a] may be there, {what:app} is something that has to be found. `with`: what they say without a word for it: "louder" is 15 more. */
export type Said = {
  words: string[]
  with?: Record<string, unknown>
  /** A hole they said no word for, as if they had: in "Who do I have to answer?" it's "me" who was written to. */ fills?: Record<
    string,
    string
  >
  /** There's no verb in it: "Volume 2" and "Alarm at seven" are a line in somebody's notes just as well. So with a text box in front it's written. */ noVerb?: true
}
/** When and where they are, for a deed that has a time in it. */
export type At = { now: number; zone: string }
export type Deed = {
  /** On the button. {what} is filled in: "Open Discord". */ says: string
  /** What the AI has to know, and nobody reads. */ tells: string
  /** Only our own code asks for it, by a rule. The AI never hears of it. */ byRule?: true
  takes: z.ZodObject
  said?: Said[]
  /** The more exact sentences stand first, and the first one that fits counts. Without it, two that say different things are nobody's. */ isInOrder?: true
  /** Who carries it out: this computer, Kakite's own pages, the apps you connected, or it's one more of your things. */
  by: 'computer' | 'kakite' | 'apps' | 'kept'
  /** With `kept`: the thing it becomes. */ makes?: (what: never, at: At) => Change
  /** It can lose something. Done at once when they named it themselves, and asked about otherwise. What others will see never goes by this: that always waits for a yes (`server/src/kinds.ts`). */
  asks?: true
  /** It only looks. */ looks?: true
  /** What it says has words in it that others wrote. */ reads?: true
  /** It takes this long at the most, when that's more than a moment. */ within?: number
}

/** Something to do, as plain data: it can be handed from one window to another, and written down. */
export type ToDo = { deed: string; with: Record<string, unknown> }
/** What was done, in a few words. `undo` is the same or another deed that puts back what was there. */
export type Did<Name extends string = string> = {
  said: string
  undo?: { does: Name; with: Record<string, unknown> }
  /** A little more of the same, for somebody it isn't enough for. */ more?: {
    says: string
    does: Name
    with: Record<string, unknown>
  }
  /** All that's left is one press, and that needs their yes. */ holds?: Holds
  /** It can't be written there: nobody is signed in, or the page looks different. */ isShut?: true
}
/** It couldn't, and why, in words a person can read. */
export class Cannot extends Error {}
