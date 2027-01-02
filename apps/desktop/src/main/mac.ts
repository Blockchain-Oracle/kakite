// What our Swift part can do, with types. Every call runs beside the main program, so a slow app never freezes ours.
import { createRequire } from 'node:module'
import { join } from 'node:path'
import type { Key, Pressed } from '@kakite/core/device/device'
import type { EarIs } from '@kakite/core/hearing/mac'
import type { Piece as Heard } from '@kakite/core/hearing/names'
import type { Came } from '@kakite/core/deeds/joined'
import type { PageForms } from '@kakite/core/deeds/page'
import type { FileKind, FilePlace } from '@kakite/core/files/found'
import type { Box, Piece, Unseen } from '@kakite/core/asking/seeing'
import type { Beside } from '@kakite/core/device/device'
import type { OpenPage } from '@kakite/core/now/call'
import type { MuteButton } from '@kakite/core/talk/ways/muted'
import type { Typed } from '@kakite/core/now/typed'
import { app, type BrowserWindow } from 'electron'
import type { Asked, Cursor, Goes, Insert, Landed, Selected } from '../contract.ts'

type Addon = { call: (name: string, input: string) => Promise<string>; listen: (hear: (news: string) => void) => void }
type News = {
  foreground?: object
  /** They let go of the mouse, and may have marked something with it. */ marked?: object
  key?: { name: string; isDown: boolean }
  learned?: { key: Pressed }
  also?: { app: string }
  click?: object
  scroll?: object
  hands?: object
  typing?: object
  typed?: Typed & { isPause: boolean }
  sounds?: { apps: SoundApp[] }
  plays?: { app: string; sound: string }
  mirroring?: { on: boolean }
  heard?: { ear: WhichEar; words: string; isFinal: boolean; pieces: Heard[]; others: string[] }
  ear?: { ear: WhichEar; is: EarIs; part?: number }
  loud?: { ear: WhichEar; decibels: number }
  piece?: { ear: WhichEar; sound: string }
  voice?: { id: string; is: 'begins' | 'said' | 'stopped' | 'cannot'; seconds: number }
}
/** What an app plays, or the microphone of one of our pages. */
export type WhichEar = 'app' | 'page'
type OneDevice = { id: string; name: string }
export type SoundApp = OneDevice & {
  path: string
  hears: boolean
  plays: boolean
  microphones: OneDevice[]
  isMusicOrGame?: boolean
  /** It keeps the Mac awake for a call, also while they're muted in it. */
  isConnected?: boolean
}

let addon: Addon | undefined
const load = () => (addon ??= createRequire(import.meta.url)(join(app.getAppPath(), 'native/out/mac.node')) as Addon)
const call = async <T>(name: string, input: unknown = null) =>
  JSON.parse(await load().call(name, JSON.stringify(input))) as T

/** The Swift part takes one listener, once. */
export const hearMac = (heard: (news: News) => void) => load().listen((news) => heard(JSON.parse(news) as News))
/** `everywhere`: whatever they open, and not only these. */
export const watchFront = (apps: string[], everywhere: boolean) => call<boolean>('watchFront', { apps, everywhere })
/** What they've just opened, without a press of theirs: only once they've said yes to that. */
export const glance = (rules: {
  never: Never
  apps: Record<string, string>
  sites: Record<string, string>
  browsers: string[]
  /** What's in there is for a machine. */ notIn: readonly string[]
  idle: number
}) => call<{ pid: number; id: string; app?: string; name: string; look: Seen } | null>('glance', rules)
/** Somebody presses their key, and doesn't wait for it. */
export const stopGlance = () => call('stopGlance')
export const offerPlace = (rules: {
  never: Never
  apps: Record<string, string>
  sites: Record<string, string>
  browsers: string[]
  idle: number
  /** Anywhere they write, but not in these apps. */ writing?: { notIn: readonly string[] }
}) => call<{ app?: string; name: string; pid: number } | null>('offerPlace', rules)
/** Seconds without a key are a pause. `null`: it stops. */
export const watchTyping = (pause: number | null) => call<boolean>('watchTyping', pause)
export const watchMarking = (isOn: boolean) => call<boolean>('watchMarking', isOn)
/** The app they've marked something in that they can only read. Never what it was. */
export const markedPlace = (rules: {
  never: Never
  notIn: readonly string[]
  /** So many letters, or it isn't worth signing. */ least: number
  idle: number
}) => call<number | null>('markedPlace', rules)
export const watchMirroring = () => call<boolean>('watchMirroring')

export type Never = {
  apps: string[]
  sites: string[]
  siteWords: string[]
  windowWords: string[]
  money: boolean
  allowed: string[]
}
/** Remembers it too: words only go back to where this was. `never` once they've let Kakite write for them, with the places it doesn't look at. */
export const whereTheyAre = (never: Never | null, pin = false) =>
  call<{ target?: string; app?: number; name?: string; cursor: Cursor; selected?: Selected }>(
    pin ? 'pin' : 'where',
    never,
  )
export const releaseTargets = () => call('releaseTargets')
export const clickedBox = (never: Never | null) =>
  call<{ cursor: Cursor; name?: string; target?: string }>('clicked', never)
export const focusNow = (allowed: boolean) => call<{ app?: number; cursor: Cursor }>('focus', allowed)
/** The words of the window they were in, with their places. `leftOut` when it's one of those, and then nothing was read. */
export type Seen = {
  /** Which look it was. A piece's number only means something in its own list. */ list: number
  leftOut?: { is: 'app' | 'site' | 'window'; id: string }
  frame?: Box
  title?: string
  pieces: Piece[]
  isCut: boolean
  points?: { by: 'mouse' | 'pen'; pieces: number[] }
  /** In a browser: where the page is from. */ site?: string
}
export const lookAt = (asked: {
  never: Never
  mouse: [number, number] | null
  ring: Box | null
  /** With what's in the menu at the top. */ menus?: boolean
}) => call<Seen>('look', asked)
/** Where these are now, on the screen. */
export const placesOf = (
  spots: { piece: number; words?: string; /** Nothing when they've looked again since. */ list?: number }[],
) => call<(Box | null)[]>('places', spots)
export const isDrawingRight = () => call<boolean>('isDrawingRight')
/** The lines of the words they had selected when they pressed their key (`held`), or of those we put there last (`ours`), as they stand on the screen now. */
export const linesOf = (which: 'held' | 'ours' | 'goes', more: { part?: string; id?: string } = {}) =>
  call<Box[] | null>('linesOf', { which, ...more })
/** The same for something the last look found. */
export const linesOfSpots = (spots: { piece: number; words?: string; list: number }[]) =>
  call<Box[] | null>('linesOfSpots', spots)
/** Waits for them when they pick. */
export const pictureOf = (asked: { picks: boolean; keeps: boolean; never: Never | null }) =>
  call<{
    picture?: { frame: Box; width: number; height: number; title?: string; picture: string }
    why?: Unseen['unseen']
    leftOut?: Seen['leftOut']
    /** They chose it in the Mac's own list, so it may be another window than the one in front. */ isPicked: boolean
  }>('picture', asked)
export const hearScrolls = (on: boolean) => call('scrolls', on)
/** What an app calls itself. */
/** What's open in each window of a browser. Nothing when it isn't one. */
export const openPages = (id: string) => call<OpenPage[] | null>('openPages', id)
export const appAt = (path: string) => call<string>('appAt', path)
export const forgetSelected = () => call('forgetSelected')
export const forgetAll = () => call('forgetAll')
export const otherBox = (id: string, target: string, never: Never) => call<boolean>('otherBox', { id, target, never })
export const checkInsertion = (id: string, never: Never) => call<ReturnType<Asked['receipt']>>('receipt', { id, never })
export const reviseInsertion = (id: string, never: Never, nextId: string, replacement?: string) =>
  call<ReturnType<Asked['reviseInsertion']>>('reviseInsertion', { id, never, nextId, replacement })
export const putWords = (
  words: string,
  goes: Goes,
  old?: string,
  target?: string,
  insertion?: Insert & { never: Never },
) =>
  call<Landed>('put', {
    words,
    target,
    insertion,
    here: goes === 'here',
    ...(goes !== 'here' && goes !== 'there' && { over: goes, old }),
  })
/** Where they were when they asked for this, for later. `now`: where the cursor is at this moment. */
export const keepPlace = (job: string, now: boolean) => call('keepPlace', { job, now })
/** A whole page, in every form an app may want. `isPlain`: it only took the words. */
export const putPage = (
  page: PageForms & { job: string; here: boolean; /** This page, for taking it out again. */ which: string },
) => call<{ landed: Landed; app?: string; isPlain: boolean; canTakeOut: boolean }>('page', page)
export const copyPage = (page: PageForms) => call('copyPage', { ...page, job: '', here: true })
export const takePageOut = (which?: string) =>
  call<'out' | 'changed' | 'elsewhere' | 'partly' | 'another'>('takePageOut', { which })
/** The Mac's own window for it. False when it can't go on paper. */
export const printThis = (path: string, name: string, on: BrowserWindow) =>
  call<boolean>('print', { path, name, window: Number(on.getNativeWindowHandle().readBigUInt64LE()) })
export const copyWords = (words: string) => call('copy', words)
/** With `asking` the Mac shows its own question. Never at the start of the app. */
export const mayType = (into: number, asking = false) => call<boolean>('mayType', { app: into, asking })

/** Takes the place of the keys from before, and says which ones the Mac gave us. */
export const listenForKeys = (keys: (Key & { name: string })[]) => call<string[]>('keys', keys)
export const learnKey = (on: boolean) => call('learnKey', on)
/** What's written on them, and whether they're in use already. */
export const nameKeys = (keys: Key[]) => call<Pressed[]>('nameKeys', keys)
export const hearClicks = (on: boolean, editor = false) => call('clicks', { on, editor })

/* ---------- calls ---------- */

/** Tells which apps hear and play, whenever that changes. */
export const watchSounds = (on: boolean) => call('sounds', on)
/** Whether the Mac lets us hear what another app plays. It has no open way to ask that, so it can be `unknown`. */
export const mayHear = () => call<'yes' | 'no' | 'unasked' | 'unknown'>('mayHear')
/** It knows one language at a time. What isn't English is heard again by somebody else: core/hearing/second.ts. */
const HEARS = 'en-US'
export const hear = (what: {
  ear: WhichEar
  app?: string
  /** So many seconds of what was there before, when it's listened to already. */ back?: number
}) => call('hear', { ...what, language: HEARS })
/** What these play comes as sound, each by itself. Nothing is written down. */
export const listenTo = (apps: string[]) => call('listenTo', apps)
export const stopHearing = (ear: WhichEar) => call('stopHearing', ear)
export const feed = (rate: number, sound: Float32Array) =>
  call('feed', { rate, sound: Buffer.from(sound.buffer, sound.byteOffset, sound.byteLength).toString('base64') })
/** Into Kakite's own microphone, and never out of the speaker. */
export const say = ({ id, sound, rate }: { id: string; sound: Uint8Array; rate: number }) =>
  call('say', { id, rate, sound: Buffer.from(sound).toString('base64') })
export const stopSaying = () => call('stopSaying')
/** `isThere`: the Mac's sound service has it. `usual`: the one apps use when nobody picked another, if it isn't ours. */
export const microphone = () =>
  call<{
    version?: number
    isThere: boolean
    isUsual: boolean
    usual?: OneDevice
    /** Every other one that's here now. */ others: OneDevice[]
  }>('microphone')
/** From the top left of the screen: x, y, width, height. The biggest one first. */
export const windowsOf = (id: string) => call<[number, number, number, number][]>('windowsOf', id)
export const makeUsual = (id: string) => call<boolean>('makeUsual', id)
/** So much at the right of its window is free afterwards. `isTry`: it only says what would happen. */
export const makeRoom = (asked: { app: string; lane: number; which: string; isTry: boolean }) =>
  call<Beside>('makeRoom', asked)
/** `page`: in a browser, the only one that counts. */
export type MuteAsked = { app: string; page?: string; muted: readonly string[]; open: readonly string[] }
/** What the microphone button of a meeting is called right now. Null: it can't be found. */
export const muteButton = (asked: MuteAsked) => call<MuteButton | null>('muteButton', asked)
/** Presses it, and only when it says that they're muted. What it's called afterwards. */
export const unmute = (asked: MuteAsked) => call<MuteButton | null>('unmute', asked)

/* ---------- another app's boxes and buttons ---------- */

/** What became of it. What the app answered to a press isn't in it, because that says nothing. */
export type Acted = 'did' | 'gone' | 'off' | 'another' | 'password' | 'full' | 'notIn'
type Spot = { list: number; piece: number; words?: string }
export const beginUsing = (never: Never) => call<{ can: boolean; isBrowser: boolean }>('beginUsing', never)
export const endUsing = () => call('endUsing')
/** What really takes a press there, by its whole name. */
export const wholeOf = (spot: Spot) => call<{ name: string; is?: string; isRow: boolean } | null>('whole', spot)
/** Only if it's still called exactly that. */
export const pressPiece = (spot: Spot & { name: string }) => call<Acted>('press', spot)
export const showPiece = (spot: Spot) => call<Acted>('showPiece', spot)
/** `isFind`: something older that's in there may go. `isFirst`: what's in there stays, and the words go in front of it. */
export const fillPiece = (spot: Spot & { isFind: boolean; isFirst?: boolean }) => call<Acted>('fill', spot)
/** Only if it's still exactly these words. */
export const emptyPiece = (spot: Spot & { words: string }) => call<Acted>('emptyPiece', spot)
/** The boxes of a form that only they can fill in, from the look with this `list`. */
export const keepYours = (asked: { list: number; groups: number[][] } | null) => call<boolean>('keepYours', asked)
export const yoursNow = () =>
  call<{ isHere: boolean; isGone: boolean; boxes: { isEmpty: boolean; at?: Box }[] } | null>('yoursNow', {})
export const enterIn = (spot: Spot) => call<Acted>('enter', spot)
/** Which button it is, what it's called, what's in the boxes and whose chat it is, until they've said yes. */
export const holdReady = (ready: Spot & { id: string; name?: string; to?: number; isKey: boolean; never: Never }) =>
  call<{
    isHeld: boolean
    to?: string
    row?: string
    stood: { name: string; words: string; goes: boolean }[]
    hasMore: boolean
  }>('hold', ready)
export type HowReady = 'ready' | 'there' | 'gone' | 'another' | 'changed' | 'off' | 'never'
export const howIsIt = (id: string, never: Never) =>
  call<{ is: HowReady; came: Came[]; isInFront: boolean }>('howIsIt', { id, never })
/** Looks once more, presses it once, and looks what came of it. */
export const pressReady = (asked: { id: string; never: Never; old?: string | undefined; words?: string | undefined }) =>
  call<{ is: 'there' | 'changed' | 'unsure' | 'no'; why?: HowReady }>('pressReady', asked)
export const hearHands = (on: boolean) => call('hands', on)

/* ---------- what they ask for on the Mac itself. Null: this Mac has no such thing ---------- */

export const sound = (to: { to?: number | undefined; by?: number | undefined; off?: boolean | undefined }) =>
  call<{ was: number; now: number; wasOff: boolean; off: boolean } | null>('sound', to)
export const softer = (how: number) => call<{ was: number; now: number }>('softer', how)
export const dark = (on: boolean) => call<{ was: boolean; now: boolean } | null>('dark', on)
export const captions = (to: { on?: boolean | undefined; size?: number | undefined }) =>
  call<{ wasOn: boolean; on: boolean; was: number; size: number }>('captions', to)
/** `isFar`: it's something that runs, and not in the places where apps are. */
type InWhich = {
  /** They named one. */ browser?: string | undefined
  /** The one they named the last time. */ usual?: string | undefined
  /** When it isn't sure which one they mean, it opens none. */ asks?: boolean
}
export const openThis = (what: string, how: InWhich = {}) =>
  call<{
    opened?: string
    isFar?: boolean
    /** The program itself. */ app?: number
    /** The browser. */ with?: string
    /** Nothing was opened: it can be any of these. */ among?: string[]
    noBrowser?: boolean
  }>('open', { what, ...how })
/** `words`: pieces of its name. `days`: only what came or changed since then. `shut`: the folders they haven't let Kakite look in. */
export const findFiles = (wanted: {
  words: string[]
  kind: FileKind
  place?: FilePlace | undefined
  days?: number | undefined
}) => call<{ files: { path: string; isFolder: boolean; at: number }[]; shut: FilePlace[] }>('findFiles', wanted)
export const appsHere = () => call<{ front?: string; open: string[]; hidden: string[]; all: string[] }>('apps')
/** The names of those that did, and what isn't open. `unsaved`: they stay, because something in them isn't saved yet. */
export const showApps = (asked: { names: string[]; isAllBut: boolean; hides: boolean }) =>
  call<{ did: string[]; notThere: string[]; unsaved?: string[] }>('showApps', asked)
export const quitApp = (name: string) => call<{ name?: string; isGone: boolean }>('quit', name)
export const windowsBeside = (apps: [left: string, right: string], which: string) =>
  call<{ done: string[]; why?: 'notAllowed' | 'notThere' | 'noWindow' | 'wont'; name?: string }>('beside', {
    apps,
    which,
  })
/** `left`: they were moved since, so they stay. */
export const windowsBefore = (which?: string) => call<{ done: string[]; left: string[] }>('asBefore', { which })

export const housings = () => call<{ screen: number; width: number; height: number }[]>('housings')
export const keepInBackground = (window: BrowserWindow) =>
  call<boolean>('keepInBackground', Number(window.getNativeWindowHandle().readBigUInt64LE()))
