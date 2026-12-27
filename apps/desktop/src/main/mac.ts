// What our Swift part can do, with types. Every call runs in the background and answers with JSON.
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { app, type BrowserWindow } from 'electron'
import type { FormBox } from '@app/core/front/contract'
import type { AddResult, DatedForMac, FormAnswer, FilledBox } from '@app/core/mac/contract'
import type { SendKey } from '@app/core/mac/kinds'
import type { LettersNow } from '@app/core/mac/contract'
import type { Envelope } from '@app/core/waiting/letters'
import type { CalendarEvent } from '@app/core/waiting/planned'

export type FrontApp = { pid: number; name: string; bundleId?: string }

export type InsertResult =
  | 'taken'
  | 'notTaken'
  | 'typed'
  | 'otherApp'
  | /** Another page or window of the same app. */ 'otherPlace'
  | 'passwordField'
  | 'notAllowed'
  | 'failed'

type FrontOf = { state: 'whole' | 'part' | 'nothing' | 'closed'; text: string; title?: string; site?: string; selected?: string; draft?: string; names: string[]; boxes: FormBox[] }
type Housing = { display: number; width: number; height: number }
/** Carbon's own numbers for a key and what's held with it. */
type SystemKey = { code: number; modifiers: number }

type Addon = { call: (name: string, input: string) => Promise<string>; listen: (hear: (news: string) => void) => void }

let addon: Addon | undefined

const load = () => (addon ??= createRequire(import.meta.url)(join(app.getAppPath(), 'native/out/mac.node')) as Addon)

async function call(name: string, input: unknown = null): Promise<unknown> {
  return JSON.parse(await load().call(name, JSON.stringify(input)))
}

type MacNews = { name: 'video'; isCarried: boolean } | { name: 'microphone' | 'playing'; apps: string[] }

/** What the Mac says by itself. The Swift part takes one listener, once. */
export const listenToMac = (hear: { video: (isCarried: boolean) => void; microphone: (apps: string[]) => void; playing: (apps: string[]) => void }) =>
  load().listen((json) => {
    const news = JSON.parse(json) as MacNews
    if (news.name === 'video') hear.video(news.isCarried)
    else hear[news.name](news.apps)
  })
/** Which apps use a microphone and which play something, every few seconds, for as long as it's on. */
export const watchSounds = (isOn: boolean) => call('watchSounds', isOn)

export const frontApp = () => call('frontApp') as Promise<FrontApp | null>
export const housings = () => call('housings') as Promise<Housing[]>
export const iconOf = (bundleId: string, size = 96) => call('icon', { bundleId, size }) as Promise<string | null>
/** An app's name, in the Mac's own language. */
export const nameOf = (bundleId: string) => call('nameOf', bundleId) as Promise<string | null>
export const systemKeys = () => call('systemKeys') as Promise<SystemKey[]>
export const keepInBackground = (window: BrowserWindow) => call('keepInBackground', Number(window.getNativeWindowHandle().readBigUInt64LE())) as Promise<boolean>

/** With `asking`, macOS shows its own question. Never call this at launch. */
export const mayInsert = (bundleId: string | undefined, asking = false) =>
  call('mayInsert', { bundleId, asking }) as Promise<boolean>

/** Some apps need two seconds before they'll say what's in a box, so this comes first. */
export const wake = (pid: number) => call('wake', pid)
export const insert = (text: string, { pid, byTyping = false }: { pid: number; byTyping?: boolean }) =>
  call('insert', { text, pid, byTyping }) as Promise<InsertResult>
/** As if they had copied it in Finder and pasted it there. */
export const insertFile = (path: string, pid: number) => call('insertFile', { path, pid }) as Promise<InsertResult>
export const copyFile = (path: string) => call('copyFile', path)
/** An answer in each box of the form that was read last. Each one is read back. */
export const fill = (answers: FormAnswer[], pid: number) => call('fill', { answers, pid }) as Promise<{ result: InsertResult; boxes: FilledBox[] }>
export const undo = (pid: number) => call('undo', pid) as Promise<boolean>
export const send = (key: SendKey, pid: number) => call('send', { key, pid }) as Promise<boolean>
/** What stands around the cursor in that app's front window, for 0.6 seconds at most. It remembers which place that was. */
export const frontOf = (pid: number) => call('front', pid) as Promise<FrontOf>
/** Whether they're still there. Another chat in the same app is another place. */
export const samePlace = (pid: number) => call('samePlace', pid) as Promise<'same' | 'other' | 'unknown'>
export const swap = (old: string, next: string, pid: number) => call('swap', { old, new: next, pid }) as Promise<InsertResult>
export const selection = (pid: number) => call('selection', pid) as Promise<string | null>

export const addReminder = (task: DatedForMac) => call('addReminder', task) as Promise<AddResult>
export const removeReminder = (id: string) => call('removeReminder', id) as Promise<boolean>
export const addEvent = (task: DatedForMac) => call('addEvent', task) as Promise<AddResult>
export const removeEvent = (id: string) => call('removeEvent', id) as Promise<boolean>

type MayRead = 'yes' | 'no' | 'unasked' | /** Mail has to be open to be asked about. */ 'closed'
/** With `asking`, macOS shows its own question. Never call these at launch. */
export const mayReadCalendar = (asking = false) => call('mayReadCalendar', asking) as Promise<MayRead>
export const mayReadMail = (asking = false) => call('mayReadMail', asking) as Promise<MayRead>
/** Between two moments, in milliseconds. Null when we may not look. */
export const plannedBetween = (from: number, to: number) => call('planned', { from, to }) as Promise<CalendarEvent[] | null>
/** What came since then and isn't answered. Only the envelopes. */
export const newestMail = (since: number, most: number) => call('newestMail', { since, most }) as Promise<{ how: Exclude<LettersNow['how'], 'off'>; messages: Envelope[]; mine: string[] }>
export const mailTexts = (ids: number[]) => call('mailTexts', ids) as Promise<{ id: number; text: string }[]>
export const answerMail = (id: number) => call('answerMail', id) as Promise<boolean>
export const openMail = (id: number) => call('openMail', id) as Promise<boolean>
/** Behind their windows. */
export const startMail = () => call('startMail') as Promise<boolean>
