// What our pages and the main program say to each other. Both sides are held to this list.
import type { Key, KeyNow, NamedKey, Pressed } from '@kakite/core/device'

/** What became of words that were put somewhere. The last two leave them on the clipboard. */
export type Landed = 'in' | 'unseen' | 'nowhere' | 'elsewhere' | 'password' | 'notAllowed' | 'notTaken'
/** `nowhere`: they're in an app, and not in a box. `unknown`: that app doesn't say. */
export type Cursor = 'box' | 'nowhere' | 'password' | 'unknown'
/**
 * Where words go. `there`: where they were when they started. `here`: where they are now.
 * The others take the place of other words: what they had selected, what we put in last, or what they've selected by now and said "put it here".
 */
export type Goes = 'there' | 'here' | 'selected' | 'ours' | 'these'

/** What they had selected when they started signing. */
export type Selected = {
  words: string
  /** It's in a box of theirs. Everything else can only be read. */
  canChange: boolean
  /** There was more of it than fits in one question. */
  isCut: boolean
  /** Words go in as plain words, so a link in it would be lost. */
  hasLink: boolean
  /** On the screen, from the top left. */
  frame?: { x: number; y: number; width: number; height: number }
}
/** Where they are, and what they're pointing at. */
export type Where = { cursor: Cursor; app: string; selected?: Selected }

/** How this Mac wants to be asked for its permission. It's another list, and another way, in each version. */
export type Asks = { list: string; how: 'drag' | 'plus' }

/** The screen Kakite comes down on: how high the camera sits in it, and how wide. */
export type Top = { width: number; height: number }

/** From the main program to the shape over the screen. */
export type Tells = {
  /** The key went down, or it was pressed in the menu. */
  start: Where & { top: Top }
  /** Pressed again, or held and let go. */
  done: null
  /** Escape. */
  stop: null
  again: Where & { top: Top }
  /** They clicked in another app while words wait for a box. */
  click: { cursor: Cursor }
  /** They switched it on in Kakite's window, and the Mac wants to be asked. */
  letMe: { top: Top }
  /** The Mac said yes. */
  allowed: null
}

/** What a page can ask. Each answers later. */
export type Asked = {
  /** `old` is what they take the place of. If that isn't what's there, nothing is touched. */
  put: (words: string, goes: Goes, old?: string) => Landed
  /** Somebody signed out. */
  forget: () => void
  copy: (words: string) => void
  /** Words are waiting: hear the next clicks. */
  waitForClick: (on: boolean) => void
  /** `signing` when the next press of the key means "I'm done". */
  now: (is: 'away' | 'there' | 'signing') => void
  /** The words that come are for wherever they are at this moment. */
  here: () => Where
  /** The mouse is on the shape. Everywhere else it goes through to the app underneath. */
  touch: (on: boolean) => void
  /** Pushed along the top edge, this far from where it was when they took it. `let go`: it stays there from now on. */
  aside: (by: number, letGo: boolean) => Top
  /** They're typing to Kakite. The app they were in stays in front. */
  typing: (on: boolean) => void
  /** Opens the Mac's list, and watches it until Kakite is switched on. */
  letMe: () => Asks
  stopAsking: () => void
  /** Kakite's own window, at one place in it. */
  open: (path: string) => void
  openCameraSwitch: () => void
  types: () => boolean
  setTypes: (on: boolean) => void
  key: () => KeyNow
  setKey: (key: Key) => void
  keepKey: () => void
  learnKey: (on: boolean) => void
  freeKeys: () => NamedKey[]
}

/** From the main program to Kakite's own window. */
export type WindowTells = { go: string; key: KeyNow; pressed: Pressed; /** The key, while they're in here. */ sign: null; types: boolean }

export type Told = Tells & WindowTells
export type Kakite = {
  ask: <Name extends keyof Asked>(name: Name, ...with_: Parameters<Asked[Name]>) => Promise<ReturnType<Asked[Name]>>
  hear: <Name extends keyof Told>(name: Name, heard: (what: Told[Name]) => void) => () => void
  /** Our own app, taken along with the mouse to the Mac's list. */
  drag: () => void
}
