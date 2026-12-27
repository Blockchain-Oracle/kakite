// What's remembered without a signed sentence: an answer they pressed, and a letter that was read to them.
import { REMEMBERS_AFTER_MS } from '../constants/memory'
import { MOST_IN_FRONT } from '../constants/mind'
import { LETTERS } from '../constants/reading'
import type { Front } from '../front/contract'
import { type Happened, remember } from './api'
import { everything } from './store'

type May = (apps: readonly (string | undefined)[]) => boolean

/** Gives back what takes it back: until then it never happened. */
export function rememberLater(happened: Omit<Happened, 'at' | 'from'>, may: May) {
  const { front, where } = happened
  const one = { ...happened, at: Date.now(), from: crypto.randomUUID() }
  const timer = setTimeout(() => {
    if (may([front?.app, front?.site, where])) void remember(one).catch(() => {})
  }, REMEMBERS_AFTER_MS)
  return () => clearTimeout(timer)
}

const READY_MADE: ReadonlySet<string> = new Set(Object.values(LETTERS))
const nameOf = async (text: string) => `letter-${[...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].slice(0, 12).map((byte) => byte.toString(16).padStart(2, '0')).join('')}`

/** Read to the end, so they know what's in it now. The same letter again has nothing new. */
export async function rememberLetter({ text, app, base }: { text: string; app?: string; base?: string }, may: May) {
  if (READY_MADE.has(text) || !may([app])) return
  const from = await nameOf(text)
  if ((await everything()).some((line) => line.from === from)) return
  const front: Front = { text: text.slice(0, MOST_IN_FRONT), app, isPart: text.length > MOST_IN_FRONT || undefined }
  await remember({ from, at: Date.now(), front, base })
}
