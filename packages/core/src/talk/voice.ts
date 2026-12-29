// The voice that says what you sign. The one you chose first. When it doesn't come in time, or can't speak their language, or there's no internet, the device's own.
import { baseOf, ENGLISH } from '../languages.ts'
import { VOICE } from './numbers.ts'

export type Spoken = 'said' | /** The browser wants a press on the page first. */ 'press' | /** Nothing here speaks this language. */ 'cannot' | 'stopped'
export type SayNews = { /** The first of it can be heard. */ begins: () => void; /** How many letters of it have been said. */ upTo: (letters: number) => void }
export type Voice = ReturnType<typeof newVoice>

const speaker = () => (typeof speechSynthesis === 'undefined' ? undefined : speechSynthesis)
let known: Promise<SpeechSynthesisVoice[]> | undefined
/** The list comes a moment after it's asked for. */
const voices = () => (known ??= new Promise((done) => {
  const its = speaker(), now = its?.getVoices() ?? []
  if (now.length || !its) return done(now)
  const come = () => done(its.getVoices())
  its.addEventListener('voiceschanged', come, { once: true })
  setTimeout(come, 1_000)
}))
/** One that lives on this device doesn't stop in the middle of a long sentence, and works without internet. */
async function voiceFor(language: string) {
  const all = (await voices()).filter(({ lang }) => baseOf(lang.replace('_', '-')).toLowerCase() === baseOf(language)), its = (one: SpeechSynthesisVoice) => (one.localService ? 4 : 0) + (one.default ? 2 : 0) + (one.lang.replace('_', '-') === language ? 1 : 0)
  return all.toSorted((a, b) => its(b) - its(a))[0]
}
export const canSay = async (language: string) => baseOf(language) === ENGLISH || Boolean(await voiceFor(language))

/** How far it is, when nobody tells: a number takes longer to say than its letters, and a full stop is a breath. */
function pacer(words: string) {
  const weights = [...words].map((one) => (/\d/.test(one) ? 3 : /[.?!]/.test(one) ? 6 : /[,;:]/.test(one) ? 4 : /\s/.test(one) ? 0.6 : 1)), all = weights.reduce((sum, one) => sum + one, 0)
  return (part: number) => { let left = part * all, at = 0; while (at < weights.length && left > 0) left -= weights[at++]!; return at }
}
/** A moment of nothing, played in the middle of a press. From then on the page may speak by itself. */
const SILENCE = 'UklGRigAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQQAAACAgICA'
const silence = () => URL.createObjectURL(new Blob([Uint8Array.from(atob(SILENCE), (one) => one.codePointAt(0)!)], { type: 'audio/wav' }))
const asPress = (error: unknown): Spoken => (error instanceof DOMException && error.name === 'NotAllowedError' ? 'press' : 'cannot')

/** `sound`: the chosen voice. It only speaks English. */
export function newVoice({ sound }: { sound: (words: string) => Promise<Blob> }) {
  const audio = new Audio()
  let turn = 0, stopNow: (() => void) | undefined, ownUntil = 0

  async function chosen(words: string, news: SayNews, isOver: () => boolean): Promise<Spoken | undefined> {
    if (performance.now() < ownUntil || !navigator.onLine) return undefined
    const its = await Promise.race([sound(words).catch(() => undefined), new Promise<undefined>((late) => { setTimeout(late, VOICE.waitsMs) })])
    if (isOver()) return 'stopped'
    if (!its) { ownUntil = performance.now() + VOICE.staysMs; return undefined }
    const address = URL.createObjectURL(its), at = pacer(words), done = Promise.withResolvers<Spoken>()
    let frame = 0
    const step = () => { frame = requestAnimationFrame(step); if (audio.duration > 0) news.upTo(at(audio.currentTime / audio.duration)) }
    const ended = () => done.resolve('said'), broke = () => done.resolve('cannot')
    audio.addEventListener('ended', ended)
    audio.addEventListener('error', broke)
    stopNow = () => { audio.pause(); done.resolve('stopped') }
    audio.src = address
    try {
      await audio.play()
      if (!isOver()) { news.begins(); step() }
    } catch (error) { done.resolve(isOver() ? 'stopped' : asPress(error)) }
    try { return await done.promise } finally {
      cancelAnimationFrame(frame)
      audio.removeEventListener('ended', ended)
      audio.removeEventListener('error', broke)
      URL.revokeObjectURL(address)
    }
  }

  async function own(words: string, language: string, news: SayNews, isOver: () => boolean): Promise<Spoken> {
    const its = speaker(), voice = await voiceFor(language)
    if (!its || (!voice && baseOf(language) !== ENGLISH)) return 'cannot'
    if (isOver()) return 'stopped'
    const done = Promise.withResolvers<Spoken>(), one = new SpeechSynthesisUtterance(words), at = pacer(words)
    if (voice) one.voice = voice
    one.lang = voice?.lang ?? language
    let frame = 0, isTold = false, startedAt = 0, late = setTimeout(() => done.resolve('cannot'), VOICE.beginsWithinMs)
    const long = (words.length / VOICE.lettersASecond) * 1_000
    // It's known to go quiet without ever saying that it's over.
    const begins = () => { if (startedAt) return; startedAt = performance.now(); clearTimeout(late); late = setTimeout(() => done.resolve('said'), long * 3 + VOICE.beginsWithinMs); news.begins(); step() }
    const step = () => { if (isTold) return; frame = requestAnimationFrame(step); news.upTo(at(Math.min(0.96, (performance.now() - startedAt) / long))) }
    one.addEventListener('start', begins)
    one.addEventListener('boundary', ({ name, charIndex, charLength }) => { if (name === 'sentence') return; isTold = true; news.upTo(charIndex + (charLength || (/^\S*/.exec(words.slice(charIndex))?.[0].length ?? 1))) })
    one.addEventListener('end', () => done.resolve('said'))
    one.addEventListener('error', ({ error }) => done.resolve(error === 'not-allowed' ? 'press' : error === 'canceled' || error === 'interrupted' ? 'stopped' : 'cannot'))
    stopNow = () => { its.cancel(); done.resolve('stopped') }
    its.speak(one)
    try { return await done.promise } finally { clearTimeout(late); cancelAnimationFrame(frame) }
  }

  const stop = () => { turn += 1; stopNow?.(); stopNow = undefined }
  return {
    /** One after the other. Whoever calls waits for the one before. */
    async say(words: string, language: string, news: SayNews): Promise<Spoken> {
      const mine = ++turn, isOver = () => mine !== turn
      const got = (baseOf(language) === ENGLISH ? await chosen(words, news, isOver) : undefined)
      const is = got === undefined || got === 'cannot' ? await own(words, language, news, isOver) : got
      if (is === 'said') news.upTo(words.length)
      return isOver() ? 'stopped' : is
    },
    /** In the middle of a press: from then on this page may speak. */
    wake() { if (audio.src) return; const its = silence(); audio.src = its; void audio.play().catch(() => { if (audio.src === its) audio.removeAttribute('src') }).finally(() => URL.revokeObjectURL(its)) },
    /** Another voice was chosen: it's tried at once. */
    anew() { ownUntil = 0 },
    stop,
    close() { stop(); audio.removeAttribute('src') },
  }
}
