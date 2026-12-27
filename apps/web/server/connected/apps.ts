// What someone can connect, what they have connected, and the way there and back.
// A connection belongs to one browser. Its permission is held by Composio, never by us.
import 'server-only'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { App, ConnectedApp, Ending } from '@app/core/connected/contract'
import type { Language } from '@app/core/i18n'
import { SigningError } from '@app/core/signing/contract'
import { connections } from '../db'
import { composioKey, dataDir } from '../env'
import { asListed, type Listed } from './catalogue'
import { type Action, AppError, type Composio, openComposio } from './composio'

/** New apps come every few days, and nobody is waiting for the newest one. */
const FRESH_MS = 24 * 60 * 60_000
const LOGOS = 'https://logos.composio.dev/api/'
const LARGEST_LOGO = 200_000
const LOGO_TIMEOUT_MS = 8_000

let client: Composio | undefined
export const composio = () => {
  const key = composioKey()
  if (!key) throw new SigningError('unknown')
  return (client ??= openComposio(key))
}
export const canConnect = () => Boolean(composioKey())

type Kept = { at: number; apps: Listed[] }
let kept: Kept | undefined
let asking: Promise<Listed[]> | undefined
/** The number goes up when we keep something else about an app. */
const file = () => join(dataDir(), 'apps-4.json')

function fromDisk(): Kept | undefined {
  try {
    return existsSync(file()) ? (JSON.parse(readFileSync(file(), 'utf8')) as Kept) : undefined
  } catch {
    // Half written, or from an older version. It's only a copy.
    return undefined
  }
}

const askForAll = () =>
  (asking ??= composio()
    .apps()
    .then((entries) => {
      const apps = asListed(entries)
      if (apps.length === 0) throw new SigningError('unknown')
      kept = { at: Date.now(), apps }
      writeFileSync(`${file()}.new`, JSON.stringify(kept))
      renameSync(`${file()}.new`, file())
      return apps
    })
    .finally(() => (asking = undefined)))

/** All of them. An older list is shown at once while a new one comes, so nobody waits for it twice. */
export async function allApps(): Promise<Listed[]> {
  kept ??= fromDisk()
  if (!kept) return askForAll()
  if (Date.now() - kept.at > FRESH_MS) void askForAll().catch(() => console.warn('the list of apps could not be renewed'))
  return kept.apps
}
export const appNamed = async (slug: string) => (await allApps()).find((app) => app.slug === slug)

/** What an action takes changes rarely, and a card asks for the same one three times: laid out, changed and pressed. */
const ACTION_FOR_MS = 60 * 60_000
const MOST_ACTIONS = 500
const actions = new Map<string, { at: number; action: Promise<Action> }>()
export async function actionNamed(slug: string): Promise<Action | undefined> {
  const known = actions.get(slug)
  if (known && Date.now() - known.at < ACTION_FOR_MS) return known.action
  const action = composio().action(slug)
  if (actions.size >= MOST_ACTIONS) actions.delete(actions.keys().next().value ?? '')
  actions.set(slug, { at: Date.now(), action })
  return action.catch((cause: unknown) => {
    actions.delete(slug)
    if (cause instanceof AppError && cause.why === 'failed') return undefined
    throw cause
  })
}

export const asShown = ({ slug, name, about, way }: Listed): App => ({ slug, name, about, way })

export async function connectedOf(person: string): Promise<ConnectedApp[]> {
  const mine = connections().of(person)
  if (mine.length === 0) return []
  const all = await allApps()
  return mine.flatMap(({ app: slug, whose, at }) => {
    const app = all.find((one) => one.slug === slug)
    return app ? [{ ...asShown(app), whose, at, sends: app.isForWords }] : []
  })
}

/** Marks a try that the Mac app made. */
const FOR_MAC = 'mac-'
const newPass = () => randomBytes(24).toString('base64url')

/** Where to send them to sign in. Each try has a user and a session of its own. */
export async function startConnecting({ person, slug, language, home, isMac }: { person: string; slug: string; language: Language; home: string; isMac?: boolean }) {
  if (!(await appNamed(slug))) throw new SigningError('unknown')
  const pass = `${isMac ? FOR_MAC : ''}${newPass()}`
  const user = `k_${randomBytes(16).toString('base64url')}`
  const session = await composio().open(user, slug)
  const { address, account } = await composio().link(session, slug, `${home}/api/apps/back?pass=${pass}`)
  connections().wait({ account, person, app: slug, user, session, language, at: Date.now() }, pass)
  return address
}

type Back = { pass: string; person: string | undefined; isRefused: boolean }
type Finished = { how: Ending; language: Language; /** For the Mac app, which finishes it. */ ticket?: string; app?: string }

/** They're back from signing in. Only the browser that asked can finish it, once. Anything else throws the permission away. */
export async function finishConnecting({ pass, person, isRefused }: Back): Promise<Finished> {
  const one = connections().comeBack(pass)
  if (!one) return { how: 'connect-lost', language: 'en' }
  const { account, app, user, language } = one
  const isForMac = pass.startsWith(FOR_MAC)
  // The Mac app asked and a browser came back, so nobody can be matched yet. The app itself brings the ticket.
  const isGood = !isRefused && (isForMac || person === one.person) && (await composio().isActive(account, user).catch(() => false))
  if (!isGood) {
    await letGo(account)
    return { how: isRefused ? 'connect-refused' : 'connect-lost', language }
  }
  if (isForMac) {
    const ticket = newPass()
    connections().waitAgain(account, ticket)
    return { how: 'connected', language, ticket, app }
  }
  const before = connections().of(one.person).filter((other) => other.app === app)
  connections().settle(account, '')
  await Promise.all(before.map((other) => letGo(other.account)))
  return { how: 'connected', language }
}

/** Ends it at the app too. One that can't be ended now stays on our list, so the clean-up tries again. */
async function letGo(account: string) {
  const isGone = await composio().end(account).catch(() => false)
  if (isGone) connections().remove(account)
  return isGone
}

/** One app, or all of them. False when a permission is still standing somewhere. */
export async function disconnect(person: string, slug?: string) {
  const ended = await Promise.all(connections().of(person).filter(({ app }) => !slug || app === slug).map(({ account }) => letGo(account)))
  return ended.every(Boolean)
}

const CLEANS_EVERY_MS = 10 * 60_000
let cleanedAt = 0
/** Never finished, or not used for as long as its cookie lives. Whoever comes by next has it done. */
export async function cleanUp() {
  if (!canConnect() || Date.now() - cleanedAt < CLEANS_EVERY_MS) return
  cleanedAt = Date.now()
  await Promise.all(connections().stale().map(letGo))
}

const logos = new Map<string, Promise<ArrayBuffer | undefined>>()
/** Browsers keep them for a week, so ours is only for the ones many people see. */
const MOST_LOGOS = 300
/** Its own logo, passed on by us: the page may only load what's ours. */
export async function logoOf(slug: string): Promise<ArrayBuffer | undefined> {
  if (!(await appNamed(slug))) return undefined
  const known = logos.get(slug)
  if (known) return known
  const coming = fetch(`${LOGOS}${encodeURIComponent(slug)}`, { redirect: 'error', signal: AbortSignal.timeout(LOGO_TIMEOUT_MS) }).then(async (answer) => {
    if (!answer.ok || !answer.headers.get('content-type')?.startsWith('image/svg+xml')) return undefined
    const picture = await answer.arrayBuffer()
    return picture.byteLength <= LARGEST_LOGO ? picture : undefined
  }).catch(() => undefined)
  if (logos.size >= MOST_LOGOS) logos.delete(logos.keys().next().value ?? '')
  logos.set(slug, coming)
  // One that didn't come is asked for again next time.
  if (!(await coming)) logos.delete(slug)
  return coming
}
