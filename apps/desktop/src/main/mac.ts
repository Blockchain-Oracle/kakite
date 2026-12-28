// What our Swift part can do, with types. Every call runs beside the main program, so a slow app never freezes ours.
import { createRequire } from 'node:module'
import { join } from 'node:path'
import type { Key, Pressed } from '@kakite/core/device'
import { app, type BrowserWindow } from 'electron'
import type { Cursor, Goes, Landed, Selected } from '../contract.ts'

type Addon = { call: (name: string, input: string) => Promise<string>; listen: (hear: (news: string) => void) => void }
type News = { key?: { name: string; isDown: boolean }; learned?: { key: Pressed }; also?: { app: string }; click?: object }

let addon: Addon | undefined
const load = () => (addon ??= createRequire(import.meta.url)(join(app.getAppPath(), 'native/out/mac.node')) as Addon)
const call = async <T>(name: string, input: unknown = null) => JSON.parse(await load().call(name, JSON.stringify(input))) as T

/** The Swift part takes one listener, once. */
export const hearMac = (heard: (news: News) => void) => load().listen((news) => heard(JSON.parse(news) as News))

/** Remembers it too: words only go back to where this was. `mayLook` once they've let Kakite write for them. */
export const whereTheyAre = (mayLook: boolean) => call<{ app?: number; name?: string; cursor: Cursor; selected?: Selected }>('where', mayLook)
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

export const housings = () => call<{ screen: number; width: number; height: number }[]>('housings')
export const keepInBackground = (window: BrowserWindow) => call<boolean>('keepInBackground', Number(window.getNativeWindowHandle().readBigUInt64LE()))
