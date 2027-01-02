// Which Kakite this is, and what it can do where it runs. Screens ask what's possible here, never what kind of computer it is.
import type { DoesHere } from '../deeds/index.ts'
import type { FaultCode } from '../faults.ts'
import type { Pass } from './hand-over.ts'
import type { MacHears } from '../hearing/mac.ts'
import type { Plays } from '../talk/voice.ts'
import type { AppCall } from '../talk/ways/app.ts'
import type { KnownHere } from './known-here.ts'
import type { Presses } from '../deeds/pressing.ts'
import type { FindsFiles, FoundFile, Opens } from '../files/found.ts'

export type App = 'web' | 'mac' | 'windows' | 'iphone' | 'android'

/** Goes up when what's sent to our server changes shape. An app on somebody's computer can be months old, and the server still answers it. */
export const SPEAKS = 1
export const OLDEST_UNDERSTOOD = 1
/** Every request says it, like "mac 1". */
export const FROM = 'kakite-from'
export const fromApp = (app: App) => `${app} ${SPEAKS}`
/** Nothing at all is fine: that's a person with a browser, looking at one address. */
export function isUnderstood(from: string | null): boolean {
  const speaks = from?.match(/^[a-z]+ (\d+)$/)?.[1]
  return from === null || (speaks !== undefined && Number(speaks) >= OLDEST_UNDERSTOOD)
}
export const TOO_OLD: FaultCode = 'not-understood'

/** A key with what's held with it. The numbers are the Mac's own. */
export type Key = { code: number; with: number }
/** `says` is what's written on each of them. */
export type NamedKey = Key & { says: string[] }
export type KeyNow = NamedKey & {
  /** Another app opened with it, too, more than once. */
  also?: string | undefined
}
export type Pressed = NamedKey & { /** Something uses it already. */ isTaken: boolean }

/** An app by its own name for itself, or the address of a site. */
export type NeverLooked = { id: string; name: string; /** Its own picture. */ icon?: string }
/** What Kakite may look at when somebody signs about their screen. It's kept on this computer only. */
export type MaySee = {
  when: 'always' | 'ask' | 'never'
  /** What they left out themselves, and what they let it look at after all. */
  apps: NeverLooked[]
  allowed: NeverLooked[]
  /** Each time they press the key it may look by itself, and offer answers to a message that's there. `undefined`: nobody has asked them yet. */
  offers?: boolean
  /** When they open something it may look through it by itself, for a date or a long letter. Our own rules do that, and nothing of it leaves this computer. */
  unasked?: boolean
}

/** Meetings and phone calls in other apps on this computer. Kept on it only. */
export type CallWays = {
  /** "Never in Zoom". */
  away: { id: string; name: string }[]
  /** Apps nobody makes for calls, that they've had one in. */
  known?: { id: string; name: string }[]
}
/** What plays in other apps on this computer: a video, a lesson, a voice message. Kept on it only. */
export type PlayWays = {
  /** This Mac can't write down what's said. */
  isTooOld?: true
  /** "Never in YouTube". */
  away: { id: string; name: string }[]
}
/** How much is free on each side of an app's own window, on the screen Kakite hangs on. Nothing: it's on another screen, or has no window. */
export type Room = { left: number; right: number } | null
/** What could be done about the app's window, so that somebody can stand beside it. `here`: there's room. `moves`: it can be moved over. `corner`: it fills the screen, or Kakite may not move it. */
export type Beside = 'here' | 'moves' | 'corner'
/** Kakite's own microphone. `old`: a newer one came with this Kakite. `using`: what apps use that nobody told anything else. */
export type OurMicrophone = { is: 'out' | 'in' | 'old'; using: 'ours' | (string & {}) }
/** `cancelled`: they didn't give the password. `inCall`: a call hears through it right now. */
export type PutIn = 'done' | 'cancelled' | 'wrong' | 'inCall'

/** A file Kakite made, with all that's in it. */
export type InHand = { id: string; name: string; kind: string; bytes: ArrayBuffer }

/** `gone`: it doesn't lie there any more, so nobody knows what they changed. `other`: something else lies in its place under its name, and only they know if that's still the one. */
export type ItsNow = 'same' | 'changed' | 'other' | 'gone'

/** What a device brings along. What isn't here, it can't do, and the screen leaves it out or says so. */
export type Device = {
  app: App
  /** A key that starts Kakite in any app. */
  key?: {
    now: () => Promise<KeyNow>
    hear: (changed: (key: KeyNow) => void) => () => void
    /** Until it's stopped, whatever they press is told here and does nothing else. */
    learn: (pressed: (key: Pressed) => void) => () => void
    set: (key: Key) => Promise<void>
    free: () => Promise<NamedKey[]>
    /** They know, and want to keep it. */
    keep: () => Promise<void>
  }
  /** Writing in other apps, once they've let it. */
  types?: {
    now: () => Promise<boolean>
    set: (on: boolean) => Promise<void>
    hear: (changed: (on: boolean) => void) => () => void
  }
  /** Looking at other apps' windows. */
  sees?: {
    now: () => Promise<MaySee>
    set: (change: Partial<MaySee>) => Promise<MaySee>
    /** They pick an app that's never looked at. */ add: () => Promise<MaySee>
  }
  /** How things work on this one computer. It never leaves it, except as a sentence beside something they ask for. `forget` without a name: all of it. */
  knows?: { now: () => Promise<KnownHere[]>; forget: (name?: string) => Promise<KnownHere[]> }
  /** It keeps itself new. `waiting`: a newer one is here, and goes in when it starts again. `news`: what's new in this one, until they've seen it. */
  keepsNew?: {
    waiting: () => Promise<string | null>
    hear: (is: (version: string) => void) => () => void
    startAgain: () => Promise<void>
    news: () => Promise<{ says: string; to: string } | null>
    knows: () => Promise<void>
  }
  /** They're signing, typing, or something of theirs is being written. Then it isn't started again. */
  busy?: (is: boolean) => void
  /** Google and Apple only sign people in on a page in a real browser. `hear` tells when they're back, and `take` gives what they brought, once. After `stop` nothing from there counts. */
  throughBrowser?: {
    open: () => Promise<void>
    stop: () => Promise<void>
    hear: (back: () => void) => () => void
    take: () => Promise<Pass | 'too-late' | null>
  }
  /** An app's own page to sign in on, in their browser. `take` gives what they came back with, once. */
  connects?: {
    open: (to: string) => Promise<void>
    hear: (back: () => void) => () => void
    take: () => Promise<string | null>
  }
  /** An app's own picture, by its id or its name. */
  iconOf?: (app: string) => Promise<string>
  /** Opens this computer's own list of where words can go. It doesn't say what they picked. A browser has its own. */
  share?: (words: string) => Promise<void>
  stopWriting?: () => Promise<void>
  /** One explicit click in an editor. Wait for any Undo before marking the draft. */
  putInBox?: (words: string) => Promise<'in' | 'unseen' | 'out' | 'undone' | 'activate'>
  /** What it can do by itself for something they asked. `id` is its own name for as long as it's on, the same for all its windows. */
  does?: {
    id: () => Promise<string>
    with: DoesHere
    /** Remembers where they were when they started asking for this. By the time it's done they can be somewhere else. `now`: where the cursor is at this moment, because a new document was opened for them. */ keepPlace: (
      job: string,
      now?: boolean,
    ) => Promise<void>
  }
  /** Other apps' boxes and buttons. Only a computer lets anybody do that. */
  presses?: Presses & { /** They said yes on this computer. */ isHere: () => void }
  /** A file that was made for them, handed to this computer. `shown`: it does something by itself when it's opened, so it's only shown where it lies. Elsewhere it's saved and given on the way a browser does that. */
  files?: {
    /** `among`: it isn't where they opened it, and it can be any of these. */
    open: (file: InHand) => Promise<'opened' | 'shown' | { among: FoundFile[] }>
    /** They said which one of those, and it opens. */
    isAt: (id: string, found: string) => Promise<Opens>
    /** `opened`: they changed it, and only its own app can put that on paper. */
    print: (file: InHand) => Promise<'printed' | 'opened'>
    share: (file: InHand) => Promise<void>
    /** How its first page looks, when this computer can say. It's opened for nobody by that. */
    looks: (file: InHand) => Promise<ArrayBuffer | null>
    /** What became of the one they opened from here. */
    now: (id: string) => Promise<ItsNow>
    /** They were asked if what lies there is still that one. With a no, the one they opened is forgotten. */
    isTheirs: (id: string, isIt: boolean) => Promise<void>
    /** What they changed, and how it looks. */
    theirs: (id: string) => Promise<{ bytes: ArrayBuffer; picture?: ArrayBuffer } | null>
    /** That's a version of its own by now, and the one on their computer belongs to it. */
    became: (id: string, its: string) => Promise<void>
  }
  /** Files of theirs by their name. Where one lies never leaves the computer. */
  finds?: FindsFiles
  /** Puts a picture where this computer keeps them. Elsewhere it's a download. */
  savePicture?: (picture: ArrayBuffer) => Promise<void>
  /** Writes down what the microphone of this page hears, by itself. */
  ear?: MacHears
  /** Kakite also hangs over their other apps, in a window of its own. It shows what comes up, hears the sounds at home and knows who's there. `isHere`: this page is that one. Without it, this page is all there is of Kakite. */
  over?: {
    isHere: boolean
    /** Something is asked there. As long as it stands, Escape makes it go. */ stands?: (gone: () => void) => () => void
    /** All of the screen, for the light behind a timer. And the keys, because any of them stops it. */ lights?: (
      is: boolean,
    ) => void
  }
  /** This computer hears by itself when somebody says their name, and only it knows the name. */
  hearsName?: MacHears
  /** A meeting or a phone call in another app. */
  calls?: {
    ways: () => Promise<CallWays>
    setWays: (change: Partial<CallWays>) => Promise<CallWays>
    microphone: () => Promise<OurMicrophone>
    putIn: () => Promise<PutIn>
    takeOut: () => Promise<PutIn>
    /** One began, or something about it changed. Nothing: it's over. */ now: (
      changed: (call: AppCall | null) => void,
    ) => () => void
    /** From the menu: this one after all. */ wanted: (is: () => void) => () => void
    /** What the others say there. */ ear: MacHears
    /** Into the meeting, through Kakite's own microphone. Nothing of it comes out of the speaker. */ voice: Omit<
      Plays,
      'isHeard'
    >
    /** Apps that nobody told anything else use Kakite's microphone from now on, until the meeting is over. */ uses: (
      is: boolean,
    ) => Promise<boolean>
    /** To the switch for hearing other apps. */ openSwitch: () => void
    beside: () => Promise<Beside>
    /** Its window moves over, and goes back to where it was afterwards. */ makesRoom: (is: boolean) => Promise<void>
    /** What the app's own button says. `undefined`: it can't be seen. */ isMuted: () => Promise<boolean | undefined>
    /** Presses that button. */ unmute: () => Promise<boolean>
  }
  /** Signing what plays in other apps. */
  plays?: { ways: () => Promise<PlayWays>; setWays: (change: Partial<PlayWays>) => Promise<PlayWays> }
  /** The key was pressed while they were in here. */
  hearSign?: (sign: () => void) => () => void
  /** The camera for Kakite's own window comes on at the notch, and stays there. */
  signsAtNotch?: () => void
  /** Only for the shape over the screen: it has no room for a page, so the window opens and asks for the yes to the camera. */
  askInWindow?: () => void
  /** The yes is there. The window steps aside, and their picture comes down in the app they were in. */
  signThere?: () => void
  /** Where the camera is switched on for Kakite, when that isn't beside an address. */
  openCameraSwitch?: () => void
  /** The same for the microphone. */
  openMicSwitch?: () => void
  /** The shape over the screen has no keyboard of its own. As long as somebody types in it, it does. */
  takesKeys?: (is: boolean) => void
}
