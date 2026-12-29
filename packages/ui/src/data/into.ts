// From their language into English, and back. The browser does it itself where it can: at once, for nothing, and what's said stays on this device. Everywhere else our server does it.
import { Fault } from '@kakite/core/faults'
import { baseOf, ENGLISH } from '@kakite/core/languages'
import { hasNot, knowsNot, numbersChanged } from '@kakite/core/signing/compare'
import type { Lost, Turned } from '@kakite/core/talk/talk'
import type { QueryClient } from '@tanstack/react-query'
import { shorten } from './signs.ts'
import { writeIt } from './writing.ts'

type Pair = { sourceLanguage: string; targetLanguage: string }
type Its = { translate: (words: string) => Promise<string> }
type Maker = { availability: (pair: Pair) => Promise<'unavailable' | 'downloadable' | 'downloading' | 'available'>; create: (pair: Pair & { monitor?: (it: EventTarget) => void }) => Promise<Its> }
const maker = () => (globalThis as { Translator?: Maker }).Translator
/** Somebody waits for an answer. After this our server is asked. */
const WAITS_MS = 20_000

const made = new Map<string, Promise<Its | undefined>>()
const nameOf = (from: string, to: string) => `${from} ${to}`
function its(from: string, to: string, monitor?: (it: EventTarget) => void, mayFetch = false) {
  const name = nameOf(from, to), before = made.get(name)
  if (before) return before
  const mine = (async () => {
    const pair = { sourceLanguage: from, targetLanguage: to }, is = await maker()?.availability(pair).catch(() => undefined)
    return is === 'available' || (mayFetch && is && is !== 'unavailable') ? maker()?.create({ ...pair, ...(monitor && { monitor }) }) : undefined
  })().catch(() => undefined)
  made.set(name, mine)
  // It wasn't there, and it can be there the next time.
  void mine.then((it) => { if (!it) made.delete(name) })
  return mine
}

/** In the middle of the press that picked it: a browser only fetches a language for somebody who's there. `part`: from 0 to 1. */
export async function getReady(language: string, part: (is: number) => void) {
  const base = baseOf(language)
  if (base === ENGLISH || !maker()) return
  await its(base, ENGLISH, (it) => it.addEventListener('downloadprogress', (event) => part((event as ProgressEvent).loaded)), true)
  await its(ENGLISH, base, undefined, true)
}

/** Looked at, never sent back: they see both. */
function lostIn(english: string, other: string, language: string, isToEnglish: boolean): Lost | undefined {
  const [had, has] = isToEnglish ? [hasNot(other, false), hasNot(english)] : [hasNot(english), hasNot(other, false)]
  if (knowsNot(baseOf(language)) && had && !has) return 'not'
  return numbersChanged(english, other).lost.length || numbersChanged(english, other).added.length ? 'number' : undefined
}

export async function into(client: QueryClient, words: string, from: string, to: string): Promise<Turned> {
  const [a, b] = [baseOf(from), baseOf(to)]
  if (a === b) return { words }
  const isToEnglish = b === ENGLISH, here = await Promise.race([its(a, b), new Promise<undefined>((late) => { setTimeout(late, WAITS_MS) })]), quick = await here?.translate(words).catch(() => undefined)
  if (quick?.trim()) return { words: quick.trim(), lost: isToEnglish ? lostIn(quick, words, from, true) : lostIn(words, quick, to, false) }
  try {
    if (isToEnglish) { const got = await shorten(client, { words, whole: true }); return { words: got.words, ...(got.lostNot && { lost: 'not' }) } }
    const got = await writeIt(client, words, { wants: 'words', tidy: 'nothing', language: to })
    if (got.is !== 'words' || !got.language || baseOf(got.language) !== b) throw new Fault('cant-turn')
    return { words: got.words, lost: lostIn(words, got.words, to, false) }
  } catch (error) { throw error instanceof Fault && error.code === 'no-internet' ? error : new Fault('cant-turn', error) }
}
