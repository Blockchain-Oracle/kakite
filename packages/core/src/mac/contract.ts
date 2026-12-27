// Everything our screens may ask this Mac to do, in one list. The app checks each request against it before doing anything.
import * as z from 'zod/mini'
import { LONGEST_IN_BOX, LONGEST_SHORTCUT_NAME, MOST_BOXES, MOST_MAC_SHORTCUTS } from '../constants/mind'
import type { Ending } from '../connected/contract'
import type { Front } from '../front/contract'
import { LANGUAGES } from '../i18n/index'
import type { Letter, Planned } from '../waiting/contract'

/** Where the panel hangs or stands. Under the camera is where eyes should be. */
export const SPOTS = ['top', 'top-left', 'top-right', 'bottom', 'bottom-left', 'bottom-right'] as const
export type Spot = (typeof SPOTS)[number]

/** As Electron writes keys. */
const keys = z.string().check(z.regex(/^((Command|Control|Alt|Shift)\+)+[A-Za-z0-9]+$|^F([1-9]|1\d|20)$/))

export { LONGEST_SHORTCUT_NAME }
/** One they made in Apple's Shortcuts app, by the identifier macOS gave it. */
const macShortcut = z.object({ id: z.string().check(z.regex(/^[0-9A-F-]{36}$/)), name: z.string().check(z.minLength(1), z.maxLength(LONGEST_SHORTCUT_NAME)) })
export type MacShortcut = z.infer<typeof macShortcut>
/** What one may say when it's done. */
export const LONGEST_RAN = 2_000
export type RanShortcut = { how: 'ran' | 'failed' | 'slow'; said?: string }

export const settings = z.object({
  /** Unset follows the Mac. */
  language: z.nullable(z.enum(LANGUAGES)),
  signKey: keys,
  actKey: keys,
  /** The key that signs in one of their own ways to write, by the way's id. */
  wayKeys: z.record(z.string().check(z.maxLength(100)), keys),
  /** They turned on "Put text in for me". Until then it's copied. */
  putsIn: z.boolean(),
  spot: z.enum(SPOTS),
  hiddenFromSharing: z.boolean(),
  camera: z.nullable(z.string().check(z.maxLength(200))),
  /** When another app starts using the microphone, the panel asks whether to follow the call. */
  offersCalls: z.boolean(),
  /** When something plays in the app in front, the panel offers captions for it, once a day. */
  offersCaptions: z.boolean(),
  /** An AI app on this Mac may search the notes of their calls. */
  sharesNotes: z.boolean(),
  /** Names in the window they're writing in may be looked at, to spell them the same way. */
  readsNames: z.boolean(),
  /** The window they're answering in is read when they press the key, and goes along with what they sign. */
  seesFront: z.boolean(),
  /** Who wrote and needs an answer, from Apple's Mail: once a day, and when they ask. */
  looksInMail: z.boolean(),
  /** What's planned, from the Mac's own calendar. */
  looksInCalendar: z.boolean(),
  /** The shortcuts they ticked. Only these can be asked for in signs. */
  macShortcuts: z.array(macShortcut).check(z.maxLength(MOST_MAC_SHORTCUTS)),
  /** The camera stays on between turns, and a wave at it starts one. */
  waves: z.boolean(),
  /** They've signed their first answer, or skipped it. */
  hasStarted: z.boolean(),
})
export type Settings = z.infer<typeof settings>
export const FIRST_SETTINGS: Settings = { language: null, signKey: 'Alt+Space', actKey: 'Alt+Shift+Space', wayKeys: {}, putsIn: false, spot: 'top', hiddenFromSharing: false, camera: null, offersCalls: true, offersCaptions: true, sharesNotes: false, readsNames: false, seesFront: false, looksInMail: false, looksInCalendar: false, macShortcuts: [], waves: false, hasStarted: false }

/** The app someone was in when they pressed the key. */
export type Target = { name: string; bundleId?: string; icon?: string; /** One of our own windows. */ isOurs: boolean }

/** What became of their words. Only "put" and "typed" mean they left the clipboard. */
export type PutResult = {
  how: 'put' | 'typed' | 'copied' | 'password' | 'other-app' | /** Another chat or page in the same app. */ 'other-place'
  /** Copied because macOS doesn't let us type there, and it could be allowed. */
  canAllow?: boolean
  /** The app in front now, when it's another one. */
  now?: Target
}

/** An answer for one box. If something else than "old" is in it by now, they wrote it themselves and it stays. */
const formAnswer = z.object({ id: z.string().check(z.maxLength(40)), old: z.string().check(z.maxLength(LONGEST_IN_BOX)), text: z.string().check(z.maxLength(LONGEST_IN_BOX)) })
export type FormAnswer = z.infer<typeof formAnswer>
export type FilledBox = { id: string; how: 'filled' | /** Something else stands there: cut short, or changed by the page. */ 'other' | 'left'; /** What's in it now. */ now: string }
/** "Elsewhere": that page isn't in front any more, so nothing was written. */
export type FillResult = { how: 'filled' | 'elsewhere' | 'password' | 'failed'; boxes: FilledBox[] }

/** Without a front there was nothing to read, or they never turned it on. The names are for spelling. */
export type FrontHere = { front?: Front; names: string[]; /** This app shows nobody what's in its window. */ isClosed?: boolean }

export type AddResult = { how: 'added' | 'notAllowed' | 'failed'; id?: string }
export type Allowed = 'yes' | 'no' | 'unasked'
export type Permissions = { camera: Allowed; putsIn: Allowed; /** Asked about only while it's on. A closed Mail can't say. */ mail: Allowed; calendar: Allowed }
/** "Empty": nobody added an account to Mail on this Mac. */
export type TurnedOn = 'on' | 'refused' | 'empty' | 'failed'
/** Anything but "read" means that nobody may say there's nothing new. */
export type LettersNow = { how: 'read' | 'off' | 'closed' | 'notAllowed' | 'empty' | 'slow' | 'failed'; letters: Letter[] }
export type Update = { step: 'none' | 'looking' | 'ready' | 'failed'; version?: string }
export type About = { version: string; opensAtLogin: boolean; update: Update; /** What an AI app has to be told to reach the notes. */ notesSetup: string }

/** One call, as an AI app may read it once they've allowed that. */
export const sharedCall = z.object({
  id: z.string().check(z.maxLength(100)),
  at: z.number(),
  minutes: z.number(),
  title: z.optional(z.string().check(z.maxLength(300))),
  about: z.optional(z.string().check(z.maxLength(4_000))),
  asked: z.array(z.string().check(z.maxLength(500))).check(z.maxLength(20)),
  said: z.string(),
})
export type SharedCall = z.infer<typeof sharedCall>
/** One time an AI app looked. Without a title it searched; with one it read that call. */
export const notesLook = z.object({ at: z.number(), app: z.string(), searched: z.optional(z.string()), read: z.optional(z.string()) })
export type NotesLook = z.infer<typeof notesLook>

const text = z.string().check(z.maxLength(20_000))
const dated = z.object({
  title: z.string().check(z.minLength(1), z.maxLength(500)),
  year: z.number(),
  month: z.number(),
  day: z.number(),
  hour: z.optional(z.number()),
  minute: z.optional(z.number()),
  every: z.optional(z.string()),
  minutes: z.optional(z.number()),
  place: z.optional(z.string()),
  alertMinutes: z.optional(z.number()),
})
export type DatedForMac = z.infer<typeof dated>

/** Longest film to send, five minutes of it, with room to spare. */
const MOST_FILM_BYTES = 120 * 1_048_576

/** Resting: nothing on. Busy: Esc cancels. Open: something to read or press. Typing: the panel has the keyboard. */
export const MODES = ['resting', 'busy', 'open', 'typing'] as const
export type Mode = (typeof MODES)[number]
export const PLACES = ['kept', 'read', 'videos', 'calls', 'apps', 'words', 'settings', 'start'] as const
export type Place = (typeof PLACES)[number]
export const PANES = ['camera', 'typing', 'reminders', 'calendar', 'mail', 'screen', 'microphone', 'sound'] as const

const nothing = z.null()
const day = z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/))
/** Mail's own number for a message. */
const letterId = z.string().check(z.regex(/^-?\d{1,10}$/))
export const REQUESTS = {
  settings: nothing,
  changeSettings: z.partial(settings),
  changeKey: z.object({ which: z.enum(['signKey', 'actKey']), keys }),
  /** A key for one of their ways to write. None takes it away. */
  changeWayKey: z.object({ way: z.string().check(z.maxLength(100)), keys: z.nullable(keys) }),
  /** While a new key is being pressed, the old ones must not fire. */
  holdKeys: z.boolean(),
  screen: nothing,
  mode: z.enum(MODES),
  /** The pointer is on the panel, so it takes clicks. Everywhere else they go to the app underneath. */
  catchPointer: z.boolean(),
  drag: z.object({ x: z.number(), y: z.number(), isOver: z.boolean() }),
  hideForAnHour: nothing,
  target: nothing,
  put: text,
  /** A film to send, held by the app until it's put, shared or dragged somewhere. There's one at a time. */
  holdFilm: z.object({
    name: z.string().check(z.minLength(1), z.maxLength(120)),
    film: z.instanceof(Uint8Array).check(z.refine((bytes) => bytes.byteLength <= MOST_FILM_BYTES)),
    /** What hangs from the pointer while it's dragged, as a PNG. */
    still: z.instanceof(Uint8Array).check(z.refine((bytes) => bytes.byteLength <= 2_000_000)),
  }),
  putFilm: nothing,
  copyFilm: nothing,
  shareFilm: nothing,
  /** They've picked it up. From here on macOS carries it. */
  dragFilm: nothing,
  /** The form they're in, box by box. It never presses a button there. */
  fillForm: z.array(formAnswer).check(z.minLength(1), z.maxLength(MOST_BOXES)),
  undoPut: nothing,
  newLine: nothing,
  /** Presses the app's own key for sending. Only ever after they've pressed for it. */
  pressSend: nothing,
  /** What's in the window they're writing in. Nothing unless they turned it on. */
  frontHere: nothing,
  /** Whether the camera may wait for a wave right now. */
  mayWait: nothing,
  /** Opens the panel to sign, about a letter if they were reading one. */
  sign: z.object({ about: z.optional(text), isFilm: z.optional(z.boolean()) }),
  swapPut: z.object({ old: text, new: text }),
  /** In the place of words they selected, only while those are still selected there. */
  putOver: z.object({ old: text, new: text }),
  allowTyping: nothing,
  copy: text,
  paste: nothing,
  selection: nothing,
  pointAt: nothing,
  icon: z.string().check(z.maxLength(200)),
  addReminder: dated,
  removeReminder: z.string().check(z.maxLength(200)),
  addEvent: dated,
  removeEvent: z.string().check(z.maxLength(500)),
  openApp: z.enum(['reminders', 'calendar', 'mail', 'shortcuts']),
  /** Lets us look in one of their apps. macOS asks them the first time. */
  turnOnApp: z.enum(['calendar', 'mail']),
  /** Messages from people they haven't answered. True when they've just asked: then a closed Mail is opened behind their windows. */
  letters: z.boolean(),
  /** Mail's own answer window comes up, and the panel to sign in. They press Send there themselves. */
  answerLetter: letterId,
  openLetter: letterId,
  /** What's in their calendar on these days. */
  planned: z.object({ from: day, to: day }),
  /** Every one they have, to tick from. */
  macShortcuts: nothing,
  /** Only one they ticked, and only ever after they've pressed for it. */
  runMacShortcut: z.object({ id: macShortcut.shape.id, input: z.nullable(text) }),
  showMacShortcut: macShortcut.shape.id,
  askCamera: nothing,
  permissions: nothing,
  openPane: z.enum(PANES),
  openHome: z.enum(PLACES),
  /** A video is being read. The Mac stays awake for it, and closing the window doesn't stop it. */
  reading: z.object({ isOn: z.boolean(), /** The one that's done now. */ done: z.optional(z.string().check(z.maxLength(500))) }),
  /** Right before the panel asks for this Mac's sound. The press may have been on the keyboard or in the window, and a page may only ask after one of its own. */
  willHear: nothing,
  /** A call is being followed. The Mac stays awake for it and updates wait. */
  calling: z.nullable(z.enum(['call', 'captions'])),
  /** The file they saved last. */
  showSaved: nothing,
  shareSaved: nothing,
  /** Every call that was kept, for the AI app they allowed. The newest first. */
  shareNotes: z.array(sharedCall),
  notesLooks: nothing,
  openAtLogin: z.boolean(),
  about: nothing,
  update: nothing,
} satisfies Record<string, z.ZodMiniType>

/** How wide and tall the camera housing is on the screen the panel is on, if it has one. */
export type ScreenNow = { housing?: { width: number; height: number }; menuBar: number; spot: Spot }
export type KeyPress = { key: 'sign' | 'act' | 'escape'; target?: Target; /** A longer one, to send as a video. */ isFilm?: boolean; /** What they're answering. */ about?: string; /** The way to write this key belongs to. */ way?: string }

export type KeyAnswer = 'changed' | 'taken' | 'same'
type Answers = {
  settings: Settings
  changeSettings: Settings
  changeKey: KeyAnswer
  changeWayKey: KeyAnswer
  holdKeys: null
  screen: ScreenNow
  mode: null
  catchPointer: null
  drag: null
  hideForAnHour: null
  target: Target | null
  put: PutResult
  holdFilm: null
  putFilm: PutResult
  copyFilm: null
  shareFilm: null
  dragFilm: null
  fillForm: FillResult
  undoPut: boolean
  newLine: boolean
  pressSend: boolean
  frontHere: FrontHere
  mayWait: boolean
  sign: null
  swapPut: PutResult
  putOver: PutResult
  allowTyping: boolean
  copy: null
  paste: string
  selection: string | null
  /** The part they drew round, as base64. No picture means they pressed Esc, or the Mac wouldn't let us see. */
  pointAt: { picture?: string; isRefused: boolean }
  icon: string | null
  addReminder: AddResult
  removeReminder: boolean
  addEvent: AddResult
  removeEvent: boolean
  openApp: null
  turnOnApp: TurnedOn
  letters: LettersNow
  answerLetter: boolean
  openLetter: boolean
  /** Null when it's off or refused. */
  planned: Planned[] | null
  macShortcuts: MacShortcut[]
  runMacShortcut: RanShortcut
  showMacShortcut: null
  askCamera: boolean
  permissions: Permissions
  openPane: null
  openHome: null
  reading: null
  willHear: null
  calling: null
  showSaved: null
  shareSaved: null
  shareNotes: null
  notesLooks: NotesLook[]
  openAtLogin: boolean
  about: About
  update: null
}
export type Requests = { [Name in keyof typeof REQUESTS]: { ask: z.infer<(typeof REQUESTS)[Name]>; answer: Answers[Name] } }
export type RequestName = keyof Requests

/** What the Mac tells our screens by itself. */
export type News = {
  settings: Settings
  key: KeyPress
  screen: ScreenNow
  go: Place
  update: Update
  /** The menu asks the panel to do something. */
  do: 'read' | 'point' | 'paste-last' | 'follow-call' | 'caption' | 'end-call'
  /** An app that people call in started using the microphone, or has let go of it. Or something is playing in the app in front. */
  call: { what: 'call' | 'playing'; name: string; bundleId: string; icon?: string } | null
  /** The Mac slept, locked, or went into a call, or it's back. */
  mayWait: boolean
  /** Someone is carrying a video, and it's close to the panel. */
  video: 'near' | 'gone'
  /** The name of a video that was read while they did something else. */
  videoRead: string
  /** They're back from signing in to an app in their browser. */
  apps: Ending
  /** What became of the file they were saving. */
  saved: 'saved' | 'dropped'
}

/** What the preload puts on the page. */
export type Bridge = {
  ask: (name: string, input: unknown) => Promise<unknown>
  listen: (name: string, listener: (news: unknown) => void) => () => void
}
