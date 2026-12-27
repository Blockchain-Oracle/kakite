// Where the words go: the app someone was in when they pressed the key. One try, and it's looked at again just before.
import { setTimeout as sleep } from 'node:timers/promises'
import { app, clipboard } from 'electron'
import { MOST_IN_FRONT } from '@app/core/constants/mind'
import type { FillResult, FormAnswer, FrontHere, PutResult, Target } from '@app/core/mac/contract'
import { sendKeyOf } from '@app/core/mac/kinds'
import { homeWindow } from './home'
import { copyFile, fill, type FrontApp, frontApp, frontOf, iconOf, insert, insertFile, type InsertResult, mayInsert, samePlace, selection, send, swap, undo, wake } from './mac'
import { settings } from './settings'

/** A sent Cmd+V sometimes gets lost in these, so one line is typed instead. */
const BROWSERS = new Set(['com.google.Chrome', 'com.google.Chrome.canary', 'org.chromium.Chromium', 'com.brave.Browser', 'com.microsoft.edgemac', 'company.thebrowser.Browser', 'com.vivaldi.Vivaldi', 'com.operasoftware.Opera'])
const OTHER_BROWSERS = new Set(['com.apple.Safari', 'org.mozilla.firefox'])
/** Text put here becomes a file on the desktop. */
const NO_TEXT = new Set(['com.apple.finder', 'com.apple.dock', 'com.apple.loginwindow'])
/** The Mac's own questions and its lock screen. They come to the front, and nothing is ever written there. */
const THE_MACS_OWN = new Set(['com.apple.UserNotificationCenter', 'com.apple.SecurityAgent', 'com.apple.coreservices.uiagent', 'com.apple.notificationcenterui', 'com.apple.controlcenter', 'com.apple.loginwindow', 'com.apple.ScreenSaver.Engine'])
/** A line break there runs what's been typed. */
const TERMINALS = new Set(['com.apple.Terminal', 'com.googlecode.iterm2', 'dev.warp.Warp-Stable', 'com.mitchellh.ghostty', 'net.kovidgoyal.kitty', 'org.alacritty', 'co.zeit.hyper', 'com.github.wez.wezterm'])
/** Nothing is ever read in these. */
const SECRET = new Set(['com.apple.Passwords', 'com.apple.keychainaccess', 'com.1password.1password', 'com.agilebits.onepassword7', 'com.bitwarden.desktop', 'com.dashlane.dashlanephonefinal', 'com.lastpass.LastPass', 'org.keepassxc.keepassxc', 'me.proton.pass.electron'])
const MOST_TYPED = 2_000
/** Less than this and the app was probably still waking up. Some need two seconds after the first question. */
const HARDLY_ANY = 40
const WAKES_AFTER_MS = 1_800
const MOST_DRAFT = 2_000
/** The titles and names the shape has room for. */
const LONGEST_NAME = 300

const IS_IN_A_BOX = "document.activeElement?.matches('textarea, input') ?? false"

let target: FrontApp | undefined
let last: { text: string; pid: number } | undefined
/** The window was read for this turn, so their words belong to that very chat or page. */
let isBound = false

const isUs = (front: FrontApp) => front.pid === process.pid
const icons = new Map<string, Promise<string | null>>()
export const icon = (bundleId: string) => {
  const known = icons.get(bundleId) ?? iconOf(bundleId).catch(() => null)
  icons.set(bundleId, known)
  return known
}

async function shown(front: FrontApp): Promise<Target> {
  const { name, bundleId } = front
  return { name, bundleId, isOurs: isUs(front), icon: (bundleId && !isUs(front) && (await icon(bundleId))) || undefined }
}

/** Remembers the app in front as the place to write. */
export async function nowIn(): Promise<Target | undefined> {
  const front = await frontApp().catch(() => null)
  isBound = false
  target = front && !THE_MACS_OWN.has(front.bundleId ?? '') ? front : undefined
  if (!front || !target) return undefined
  // Only once they've turned it on: asking an app anything before that makes newer Macs list us as refused.
  if (settings().putsIn && !isUs(front)) void wake(front.pid).catch(() => {})
  return shown(front)
}

const isOneLine = (text: string) => !text.includes('\n') && text.length <= MOST_TYPED

async function copied(text: string, canAllow = false): Promise<PutResult> {
  await clipboard.writeText(text)
  return { how: 'copied', canAllow }
}

async function answer(result: InsertResult, copy: (canAllow: boolean) => Promise<PutResult>): Promise<PutResult> {
  if (result === 'taken') return { how: 'put' }
  if (result === 'typed') return { how: 'typed' }
  if (result === 'passwordField') return { how: 'password' }
  if (result === 'otherPlace') return { how: 'other-place', now: target && (await shown(target)) }
  if (result === 'otherApp') {
    // The next press goes there, now that they've seen its name.
    return { how: 'other-app', now: await nowIn() }
  }
  // It's already waiting on the clipboard when the app never asked for it.
  return result === 'notTaken' ? { how: 'copied' } : copy(result === 'notAllowed')
}

/** Another chat than the one that was read. Once they've seen that and press again, it's this one. */
async function isElsewhere(pid: number) {
  if (!isBound || (await samePlace(pid).catch(() => 'unknown')) !== 'other') return false
  isBound = false
  return true
}

/** A film, into the chat or the email they're in. It can't be taken out again: every app does something else with Undo there. */
export async function putFile(path: string): Promise<PutResult> {
  last = undefined
  const copy = async (canAllow = false): Promise<PutResult> => {
    await copyFile(path)
    return { how: 'copied', canAllow }
  }
  // In a terminal its address would be typed out as words.
  if (!target || isUs(target) || TERMINALS.has(target.bundleId ?? '')) return copy()
  if (!settings().putsIn) return copy(true)
  const { pid } = target
  if (await isElsewhere(pid)) return { how: 'other-place', now: await shown(target) }
  return answer(await insertFile(path, pid), copy)
}

export async function put(text: string): Promise<PutResult> {
  last = undefined
  if (!target) return copied(text)
  const { pid, bundleId = '' } = target
  if (isUs(target)) {
    const window = homeWindow()
    const canWrite: unknown = await window?.webContents.executeJavaScript(IS_IN_A_BOX)
    if (!window || !canWrite) return copied(text)
    await window.webContents.insertText(text)
    return { how: 'put' }
  }
  if (NO_TEXT.has(bundleId)) return copied(text)
  if (!settings().putsIn) return copied(text, true)
  if (await isElsewhere(pid)) return { how: 'other-place', now: await shown(target) }
  // No line break at the end: in a terminal or a chat it could send.
  const clean = text.trimEnd()
  const result = await insert(clean, { pid, byTyping: BROWSERS.has(bundleId) && isOneLine(clean) })
  if (result === 'taken' || result === 'typed') last = { text: clean, pid }
  return answer(result, (canAllow) => copied(clean, canAllow))
}

export const undoPut = async () => {
  if (target && isUs(target)) {
    homeWindow()?.webContents.undo()
    return true
  }
  if (!last || !(await undo(last.pid))) return false
  // Once only: another one would take back something of theirs.
  last = undefined
  return true
}

/** A new line, behind words we just put there. */
export async function newLine() {
  if (!target) return false
  if (isUs(target)) {
    await homeWindow()?.webContents.insertText('\n')
    return true
  }
  const { pid, bundleId = '' } = target
  if (last?.pid !== pid || TERMINALS.has(bundleId) || !settings().putsIn) return false
  const result = await insert('\n', { pid })
  if (result === 'taken') last = { text: '\n', pid }
  return result === 'taken'
}

/** Sends what's written there, in an app whose key for it we know, and only words that we put there. */
export async function pressSend() {
  const key = sendKeyOf(target?.bundleId)
  if (!target || !key || last?.pid !== target.pid || !settings().putsIn) return false
  const isSent = await send(key, target.pid)
  if (isSent) last = undefined
  return isSent
}

const short = (text?: string) => text?.slice(0, LONGEST_NAME) || undefined

/** What they're answering. Read once per turn, while the camera starts, so signing never waits for it. */
export async function frontHere(): Promise<FrontHere> {
  const { putsIn, readsNames, seesFront } = settings()
  const now = target
  // Two smaller things were offered first: the names alone, and never in a browser.
  const isForNames = readsNames && !BROWSERS.has(now?.bundleId ?? '') && !OTHER_BROWSERS.has(now?.bundleId ?? '')
  if (!now || isUs(now) || !putsIn || !(seesFront || isForNames) || SECRET.has(now.bundleId ?? '')) return { names: [] }
  try {
    let read = await frontOf(now.pid)
    if (read.text.length < HARDLY_ANY) {
      await sleep(WAKES_AFTER_MS)
      // They've gone on to something else in the meantime.
      if (target !== now || (await frontApp())?.pid !== now.pid) return { names: read.names }
      read = await frontOf(now.pid)
    }
    if (target !== now) return { names: [] }
    if (!seesFront) return { names: read.names }
    isBound = true
    const { state, title, site, selected, draft, names, boxes } = read
    // A page can be nothing but boxes. Then what they ask for is what it says.
    const text = read.text || boxes.map(({ label }) => label).join('\n')
    if (!text) return { names, isClosed: state === 'closed' }
    return {
      names,
      front: { text: text.slice(0, MOST_IN_FRONT), app: short(now.name), title: short(title), site: short(site), selected: selected?.slice(0, MOST_IN_FRONT), draft: draft?.slice(-MOST_DRAFT), isPart: state === 'part' || undefined, boxes: boxes.length > 0 ? boxes : undefined },
    }
  } catch {
    return { names: [] }
  }
}

/** The boxes of the page that was read for this turn, and no other. Whoever changed page since has to go back to it. */
export async function fillForm(answers: FormAnswer[]): Promise<FillResult> {
  last = undefined
  const now = target
  if (!now || isUs(now) || !settings().putsIn) return { how: 'failed', boxes: [] }
  const { result, boxes } = await fill(answers, now.pid)
  const how = result === 'taken' ? 'filled' : result === 'otherApp' || result === 'otherPlace' ? 'elsewhere' : result === 'passwordField' ? 'password' : 'failed'
  return { how, boxes }
}

/** For a second reading that comes in late: only if the first sentence still stands there as it was. */
export async function swapPut(old: string, next: string): Promise<PutResult> {
  if (!last || last.text !== old.trimEnd()) return copied(next)
  const result = await swap(last.text, next.trimEnd(), last.pid)
  if (result !== 'taken') return copied(next)
  last = { ...last, text: next.trimEnd() }
  return { how: 'put' }
}

/** In the place of words they selected. If those aren't selected there any more, it would only land beside them, so it's copied. */
export async function putOver(old: string, next: string): Promise<PutResult> {
  if (!target || isUs(target) || !settings().putsIn) return copied(next, !settings().putsIn)
  const { pid, bundleId = '' } = target
  if ((await selection(pid).catch(() => null)) !== old) return copied(next)
  // A whole paragraph is selected with the line break at its end. Without it the next one would move up.
  const clean = next.trim()
  const isInTerminal = TERMINALS.has(bundleId)
  const whole = isInTerminal ? clean : `${old.slice(0, old.length - old.trimStart().length)}${clean}${old.slice(old.trimEnd().length)}`
  const result = await insert(whole, { pid, byTyping: BROWSERS.has(bundleId) && isOneLine(whole) })
  last = result === 'taken' || result === 'typed' ? { text: whole, pid } : undefined
  return answer(result, (canAllow) => copied(clean, canAllow))
}

/** Shows macOS's own question for the app they're in. */
export const allowTyping = () => mayInsert(target?.bundleId ?? app.name, true)

export async function selectedText() {
  const front = await frontApp()
  if (!front || isUs(front) || !settings().putsIn || SECRET.has(front.bundleId ?? '')) return null
  return selection(front.pid)
}
