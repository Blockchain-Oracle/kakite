// What our Swift part can do, with types. Every call runs beside the main program, so a slow app never freezes ours.
import { createRequire } from 'node:module'
import { join } from 'node:path'
import type { Key, Pressed } from '@kakite/core/device'
import type { Box, Piece, Unseen } from '@kakite/core/seeing'
import { app, type BrowserWindow } from 'electron'
import type { Cursor, Goes, Landed, Selected } from '../contract.ts'

type Addon = { call: (name: string, input: string) => Promise<string>; listen: (hear: (news: string) => void) => void }
type News = { key?: { name: string; isDown: boolean }; learned?: { key: Pressed }; also?: { app: string }; click?: object; scroll?: object }

let addon: Addon | undefined
const load = () => (addon ??= createRequire(import.meta.url)(join(app.getAppPath(), 'native/out/mac.node')) as Addon)
const call = async <T>(name: string, input: unknown = null) => JSON.parse(await load().call(name, JSON.stringify(input))) as T

/** The Swift part takes one listener, once. */
export const hearMac = (heard: (news: News) => void) => load().listen((news) => heard(JSON.parse(news) as News))

export type Never = { apps: string[]; sites: string[]; siteWords: string[]; windowWords: string[]; money: boolean; allowed: string[] }
/** Remembers it too: words only go back to where this was. `never` once they've let Kakite write for them, with the places it doesn't look at. */
export const whereTheyAre = (never: Never | null) => call<{ app?: number; name?: string; cursor: Cursor; selected?: Selected }>('where', never)
/** The words of the window they were in, with their places. `leftOut` when it's one of those, and then nothing was read. */
export type Seen = { leftOut?: { is: 'app' | 'site' | 'window'; id: string }; frame?: Box; title?: string; pieces: Piece[]; isCut: boolean; points?: { by: 'mouse' | 'pen'; pieces: number[] } }
export const lookAt = (asked: { never: Never; mouse: [number, number] | null; ring: Box | null }) => call<Seen>('look', asked)
/** Where these are now, on the screen. */
export const placesOf = (spots: { piece: number; words?: string }[]) => call<(Box | null)[]>('places', spots)
export const isDrawingRight = () => call<boolean>('isDrawingRight')
/** Waits for them when they pick. */
export const pictureOf = (asked: { picks: boolean; keeps: boolean; never: Never | null }) => call<{ picture?: { frame: Box; width: number; height: number; title?: string; picture: string }; why?: Unseen['unseen']; leftOut?: Seen['leftOut']; /** They chose it in the Mac's own list, so it may be another window than the one in front. */ isPicked: boolean }>('picture', asked)
export const hearScrolls = (on: boolean) => call('scrolls', on)
/** What an app calls itself. */
export const appAt = (path: string) => call<string>('appAt', path)
export const forgetSelected = () => call('forgetSelected')
export const forgetAll = () => call('forgetAll')
export const putWords = (words: string, goes: Goes, old?: string) => call<Landed>('put', { words, here: goes === 'here', ...(goes !== 'here' && goes !== 'there' && { over: goes, old }) })
export const copyWords = (words: string) => call('copy', words)
/** With `asking` the Mac shows its own question. Never at the start of the app. */
export const mayType = (into: number, asking = false) => call<boolean>('mayType', { app: into, asking })

/** Takes the place of the keys from before, and says which ones the Mac gave us. */
export const listenForKeys = (keys: (Key & { name: string })[]) => call<string[]>('keys', keys)
export const learnKey = (on: boolean) => call('learnKey', on)
/** What's written on them, and whether they're in use already. */
export const nameKeys = (keys: Key[]) => call<Pressed[]>('nameKeys', keys)
export const hearClicks = (on: boolean) => call('clicks', on)

/* ---------- what they ask for on the Mac itself. Null: this Mac has no such thing ---------- */

export const sound = (to: { to?: number | undefined; by?: number | undefined; off?: boolean | undefined }) => call<{ was: number; now: number; wasOff: boolean; off: boolean } | null>('sound', to)
export const softer = (how: number) => call<{ was: number; now: number }>('softer', how)
export const dark = (on: boolean) => call<{ was: boolean; now: boolean } | null>('dark', on)
export const captions = (to: { on?: boolean | undefined; size?: number | undefined }) => call<{ wasOn: boolean; on: boolean; was: number; size: number }>('captions', to)
/** `isFar`: it's something that runs, and not in the places where apps are. */
export const openThis = (what: string) => call<{ opened?: string; isFar?: boolean }>('open', what)
export const appsHere = () => call<{ front?: string; open: string[]; hidden: string[]; all: string[] }>('apps')
/** The names of those that did, and what isn't open. */
export const showApps = (asked: { names: string[]; isAllBut: boolean; hides: boolean }) => call<{ did: string[]; notThere: string[] }>('showApps', asked)
export const quitApp = (name: string) => call<{ name?: string; isGone: boolean }>('quit', name)
export const windowsBeside = (left: string, right: string) => call<{ done: string[]; why?: 'notAllowed' | 'notThere' | 'noWindow' | 'wont'; name?: string }>('beside', [left, right])
export const windowsBefore = () => call<string[]>('asBefore')

export const housings = () => call<{ screen: number; width: number; height: number }[]>('housings')
export const keepInBackground = (window: BrowserWindow) => call<boolean>('keepInBackground', Number(window.getNativeWindowHandle().readBigUInt64LE()))
