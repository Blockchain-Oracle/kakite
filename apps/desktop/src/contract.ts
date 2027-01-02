// What our pages and the main program say to each other. Both sides are held to this list.
import type { OnComputer } from '@kakite/core/deeds/computer'
import type { DidHere, InAWindow } from '@kakite/core/deeds/index'
import type {
  CallWays,
  InHand,
  ItsNow,
  Key,
  KeyNow,
  MaySee,
  NamedKey,
  OurMicrophone,
  PlayWays,
  Pressed,
  PutIn,
} from '@kakite/core/device/device'
import type { Pass } from '@kakite/core/device/hand-over'
import type { MacHeard } from '@kakite/core/hearing/mac'
import type { KnownHere } from '@kakite/core/device/known-here'
import type { Facts } from '@kakite/core/now/now'
import type { Offered } from '@kakite/core/now/offered'
import type { Example, Hint } from '@kakite/core/now/offers'
import type { Presses } from '@kakite/core/deeds/pressing'
import type { FindsFiles, FoundFile, Opens } from '@kakite/core/files/found'
import type { HeldHow, Leaving } from '@kakite/core/asking/held'
import type { Box, Mark, Placed, Sees, Unseen } from '@kakite/core/asking/seeing'

/** What became of words that were put somewhere. The last two leave them on the clipboard. */
export type Insert = { id: string; after?: string }
export type Landed =
  | 'cancelled'
  | 'behind'
  | 'in'
  | 'unseen'
  | 'nowhere'
  | 'elsewhere'
  | 'password'
  | 'notAllowed'
  | 'notTaken'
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
  /** The words of a link in it. Words go in as plain words, so it would be lost. */
  link?: string
  /** On the screen, from the top left. */
  frame?: { x: number; y: number; width: number; height: number }
}
/** Where they are, and what they're pointing at. */
export type Where = { target?: string; cursor: Cursor; app: string; selected?: Selected }

/** How this Mac wants to be asked for its permission. It's another list, and another way, in each version. */
export type Asks = { list: string; how: 'drag' | 'plus' }

/** The screen Kakite comes down on: how high the camera sits in it, and how wide. */
export type Top = {
  width: number
  height: number
  /** Where the shape is, from the middle of its window. It's only anywhere else while that's as wide as the screen. */ aside?: number
}

/** `picture`: only if the Mac lets us without asking. `pick`: they choose the window in the Mac's own list. `yes`: they were asked first, and said so. `itself`: nobody asked anything yet, so only its words, and only if they said once that it may. */
export type LooksHow = 'words' | 'yes' | 'picture' | 'pick' | 'itself'
/** What's on the glass over the screen. */
export type Glass = {
  /** Of the screen it's over. The page itself only knows after a while. */ width: number
  height: number
  /** The window Kakite is looking at. */ looksAt?: Box | undefined
  marks: Placed[]
  /** Where there are words, so no number lies on one. */ words?: Box[]
  /** On a picture: where something stands. */ ink?: Box[]
  /** The words they selected, line by line, or the ones that took their place. */ held?:
    | ({
        how: HeldHow
        lines: Box[]
        /** With `yours`: which number each has. */ numbers?: number[]
        /** With `signs`: the sentence they're at. */ strong?: Box[]
      } & Partial<Leaving>)
    | undefined
  /** They draw round something themselves. */ isPen: boolean
}
/** A picture of the window, and what's drawn on it in the picture's own points. `one` of the screen's is this many of those. */
export type Kept =
  | { picture: string; width: number; height: number; one: number; marks: Placed[] }
  | { why: 'closed' | 'another' }

/** A call in another app: it hears and plays at the same time, and that's all anybody needs to know. */
export type Call = {
  id: string
  /** What "never here" is kept under: the app, or the page it's in. */
  key: string
  /** The app, or the page it's in: "Zoom", "Google Meet". */
  name: string
  /** It counts as one since then. */ since: number
  /** Our picture of that page. An app's own comes from the Mac. */
  logo?: string
  /** Kakite's own microphone is the one that it uses, right now. */
  hearsUs: boolean
  /** The one it uses instead. */
  microphone?: string | undefined
  /** It has let go of every microphone. They hung up, muted themselves or changed their headphones, and nobody knows which. `plays`: its sound is still there. */
  gone?: { plays: boolean } | undefined
  /** Another app that hears through Kakite's microphone at the same time. */
  also?: string | undefined
}
/** Something plays there. Whether anybody talks in it, nobody knows yet. */
export type PlayingApp = { id: string; name: string }
/** The one that's listened to, and what else plays. `may`: the Mac asks them right now if Kakite may, or they've said no to it. */
export type Playing = {
  apps: PlayingApp[]
  alternatives: PlayingApp[]
  ways: PlayWays
  may?: 'asking' | 'notAllowed' | undefined
}
export type Voiced = { id: string; is: 'begins' | 'said' | 'stopped' | 'cannot'; seconds: number }

/** From the main program to the shape over the screen. */
/** `could`: everything that fits there, the most useful first. */
export type MacOffer = { id: number; could: Offered[]; keys: string[] }
export type Tells = {
  /** What goes on here, as far as the Mac knows. Only what's new. */ facts: Partial<Facts>
  offer: MacOffer | null
  /** The key went down, or it was pressed in the menu. */
  /** `offered`: they pressed that, and nothing else. `knows`: they've come here by themselves, so nobody has to tell them about this app. `isAsked`: a question of Kakite's stands there already, and waits under their picture. `inKakite`: nothing is known about a box, and what they sign is for Kakite's own window. */
  start: Where & { top: Top; offered?: Offered; knows?: Example; isAsked?: true; peek?: boolean; inKakite?: true }
  /** It all ends at once. `password`: because they're in a box for one. */ secure: 'password' | null
  fold: null
  power: boolean
  audience: { sharing: boolean; quiet: boolean }
  /** Pressed again, or held and let go. */
  done: null
  /** Escape. */
  stop: null
  again: Where & { top: Top }
  putting: null
  placed: { id: string; top: Top; app: string }
  chooseBox: { top: Top; missed: boolean }
  boxClosed: null
  /** They clicked in another app while words wait for a box. */
  click: { cursor: Cursor; target?: string }
  /** They switched it on in Kakite's window, and the Mac wants to be asked. */
  letMe: { top: Top }
  /** The Mac said yes. */
  allowed: null
  /** What was drawn doesn't fit any more, so it's gone. */
  wiped: 'moved' | null
  /** They drew round something. */
  round: null
  /** A call began, or something about it changed. Nothing: it's over. */
  call: { call: Call | null; ways: CallWays }
  /** From the menu: they want this one signed after all. */
  signCall: null
  plays: Playing
  /** From the menu: this one, now. */
  signPlay: PlayingApp
  /** A moment of what this app plays, written as letters. */
  playing: { app: string; sound: string }
  playHeard: MacHeard
  /** Kakite's own window is in front, or isn't any more. What they sign then is for Kakite, and not for a call. */
  inKakite: boolean
  heard: MacHeard
  /** The same, from the microphone, while it listens for their name. */
  homeHeard: MacHeard
  /** What the microphone hears in a talk. */ pageHeard: MacHeard
  /** Kakite's window, at this address. */ opens: string
  voiced: Voiced
}

/** What a page can ask. Each answers later. */
export type Asked = {
  /** All of them, for a page that has just begun. */ facts: () => Partial<Facts>
  /** The kinds they still want to hear about. */ suggestions: (kinds: readonly Hint[]) => void
  offerVisible: (id: number, kind: Hint, isVisible: boolean) => void
  acceptOffer: (id: number) => boolean
  /** Something was asked at the notch. As long as it stands there, Escape makes it go. */ question: (
    is: boolean,
  ) => void
  audience: () => Tells['audience']
  /** `old` is what they take the place of. If that isn't what's there, nothing is touched. */
  put: (words: string, goes: Goes, old?: string, target?: string, insertion?: Insert) => Landed
  otherBox: (id: string, target: string) => boolean
  receipt: (id: string) => { joined: boolean; lifetimeMs: number } | null
  reviseInsertion: (
    id: string,
    nextId: string,
    replacement?: string,
  ) => 'removed' | 'replaced' | 'uncertain' | 'changed'
  /** From Kakite's own window: it steps aside, and the words go into the box they were in before. */
  connection: () => 'server' | 'live' | 'ready'
  cancelBox: () => void
  stopWriting: () => void
  putInBox: (words: string) => 'in' | 'unseen' | 'out' | 'undone' | 'activate'
  /** Opens the Mac's own list of where words can go, at the mouse. It never says what they picked. */
  share: (words: string) => void
  /** Somebody signed out. */
  forget: () => void
  copy: (words: string) => void
  /** Words are waiting: hear the next clicks. */
  waitForClick: (on: boolean, needsBox?: boolean) => void
  /** `signing` when the next press of the key means "I'm done". */
  now: (is: 'away' | 'there' | 'signing', escape?: boolean) => void
  /** Something goes on beside the resting shape, so it can still be seen. */
  beside: (is: boolean) => void
  /** A timer has ended, or something rang at home: all of the screen, until they've seen it. `keys`: any key stops it, so they come here. */
  ring: (is: boolean, keys?: boolean) => void
  /** Somebody signs to them, and stands anywhere on the screen. The shape stays where it was. `inCall`: Escape goes on belonging to the app they're in. */
  stand: (is: boolean, inCall: boolean) => Top
  /** Something about a call can be seen, also while the shape rests. */
  calling: (is: boolean) => Top | null
  /** Listens to the call, and nothing else. The Mac asks them about that the first time. */
  hearCall: () => void
  /** Or to the microphone of this page, in the pieces it feeds. */
  hearPage: () => void
  feed: (rate: number, sound: Float32Array) => void
  /** The same, for whoever listens at home: they want to know when somebody says their name. A talk in Kakite's window goes first. */
  hearHome: () => void
  stopHearingHome: () => void
  stopHearingPage: () => void
  stopHearing: () => void
  /** How much of the screen is free on each side of the call's own window. */
  /** The picture of an app that makes a sound. Empty when there's none. */
  iconOf: (id: string) => string
  besideCall: () => { left: number; right: number } | null
  acceptPlay: (choice: PlayingApp | null, explicit?: boolean) => boolean
  playingNow: () => Playing
  playWays: () => PlayWays
  setPlayWays: (change: Partial<PlayWays>) => PlayWays
  /** Writes down what this app says from now on, and so many seconds of what it has said already. */
  writePlay: (app: string, back: number) => void
  stopPlay: () => void
  besidePlay: (app: string) => { left: number; right: number } | null
  /** Into the call, through Kakite's own microphone. Nothing of it comes out of the speaker. */
  say: (what: { id: string; sound: Uint8Array; rate: number }) => void
  stopSaying: () => void
  callWays: () => CallWays
  setCallWays: (change: Partial<CallWays>) => CallWays
  microphone: () => OurMicrophone
  putMicrophoneIn: () => PutIn
  takeMicrophoneOut: () => PutIn
  /** Apps that nobody told anything else use Kakite's microphone from now on, until the call is over. */
  useMicrophone: (is: boolean) => boolean
  /** Where the Mac lets apps hear each other. */
  openHearingSwitch: () => void
  /** The words that come are for wherever they are at this moment. */
  here: (pin?: boolean) => Where
  /** They've left the box for the password, and did nothing else with Kakite meanwhile. */ passwordLeft: () => boolean
  fromLine: (peek: boolean) => void
  restAt: () => Top
  windowCamera: (active: boolean) => void
  /** They pressed Sign in Kakite's own window. The camera comes on at the notch. */ signInKakite: () => void
  /** The mouse is on the shape. Everywhere else it goes through to the app underneath. */
  touch: (on: boolean) => void
  /** Looks at the window they signed about. By itself only with `itself`. */
  look: (how: LooksHow, target?: string) => Sees | Unseen
  /** On what was seen last. No marks take away what's there. The shape steps aside for them, as far as what it says next needs. Says if anything could be drawn. */
  draw: (marks: Mark[], next: 'line' | 'card', stays: boolean) => { isDrawn: boolean; top?: Top }
  wipe: () => void
  /** Marks the words they selected, where they stand. With nothing the marks go. `part`: only these of them. */
  mark: (how: HeldHow | null, part?: string) => boolean
  /** Somebody signs words of another app to them, and they're marked there. `part`: the sentence they're at. Gives back where all of it stands on this screen, and if that sentence could be found. */
  signs: (what: 'selected' | 'letter' | null, part?: string) => { box: Box; isMarked: boolean } | null
  /** They want to draw round something, or don't any more. */
  pen: (on: boolean) => void
  /** They did, here on the glass. */
  drewRound: (path: string, box: Box) => void
  /** The window with the drawing on it, to put together and keep. */
  pictureWithMarks: () => Kept
  saveDrawing: (png: ArrayBuffer) => void
  showDrawing: () => void
  /** What it just didn't look at isn't a bank after all, or they want it anyway. */
  lookAnyway: (how: 'once' | 'always') => void
  sees: () => MaySee
  /** What this Mac knows locally about apps and browsers. */
  knownHere: () => KnownHere[]
  forgetHere: (name?: string) => KnownHere[]
  setSees: (change: Partial<MaySee>) => MaySee
  addNever: () => MaySee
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
  openMicSwitch: () => void
  /** They've said yes to the camera in the window. It steps aside, and their picture comes down where they were. */
  signThere: () => void
  types: () => boolean
  setTypes: (on: boolean) => void
  key: () => KeyNow
  setKey: (key: Key) => void
  keepKey: () => void
  learnKey: (on: boolean) => void
  freeKeys: () => NamedKey[]
  /** Signing in in their own browser, and what they came back with. */
  openBrowser: () => void
  /** They don't want to any more, or came in another way. */
  stopBrowser: () => void
  /** An app's own page to sign in on. */
  openPage: (to: string) => void
  takeApp: () => string | null
  takePass: () => Pass | 'too-late' | null
  /** A newer Kakite is here, and goes in the next time it starts. */
  newKakite: () => string | null
  startAgain: () => void
  /** They're signing in Kakite's own window, or something of theirs is being written there. */
  busy: (is: boolean) => void
  /** This Mac's own name for as long as Kakite is open. Both pages have the same one. */
  itsName: () => string
  /** Something they asked for that happens on this Mac. */
  doHere: (
    name: Exclude<OnComputer, InAWindow>,
    what: Record<string, unknown>,
    job: string,
  ) => { did: DidHere } | { cannot: string }
  /** Where they were when they started asking for this, or with `now` where the cursor is by now. What belongs in their document goes there. */
  keepPlace: (job: string, now?: boolean) => void
  /** A file that was made for them. */
  openFile: (file: InHand) => 'opened' | 'shown' | { among: FoundFile[] }
  fileIsAt: (id: string, found: string) => Opens
  printFile: (file: InHand) => 'printed' | 'opened'
  shareFile: (file: InHand) => void
  /** What became of the one they opened from here, and what they changed in it. */
  fileNow: (id: string) => ItsNow
  fileIsTheirs: (id: string, isIt: boolean) => void
  looksOfFile: (file: InHand) => ArrayBuffer | null
  theirFile: (id: string) => { bytes: ArrayBuffer; picture?: ArrayBuffer } | null
  fileBecame: (id: string, its: string) => void
  /** Files of theirs by their name. */
  finds: (name: keyof FindsFiles, with_: unknown[]) => unknown
  /** Another app's boxes and buttons, one thing at a time. */
  presses: (name: keyof Presses, with_: unknown[]) => unknown
  /** They said yes to something here. */
  isHere: () => void
  /** After it updated itself, until they've seen it. */
  whatsNew: () => { says: string; to: string } | null
  knowsWhatsNew: () => void
}

/** From the main program to Kakite's own window. */
export type WindowTells = {
  go: string
  key: KeyNow
  pressed: Pressed
  /** The key, while they're in here. */ sign: null
  types: boolean
  newKakite: string
  /** From the browser. */ cameBack: null
  /** And from an app's page. */ appBack: null
}

/** And to the glass. */
export type GlassTells = { glass: Glass }

export type Told = Tells & WindowTells & GlassTells
export type Kakite = {
  ask: <Name extends keyof Asked>(name: Name, ...with_: Parameters<Asked[Name]>) => Promise<ReturnType<Asked[Name]>>
  hear: <Name extends keyof Told>(name: Name, heard: (what: Told[Name]) => void) => () => void
  /** Our own app, taken along with the mouse to the Mac's list. */
  drag: () => void
}
