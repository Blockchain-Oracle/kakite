// The voice that says what you sign. The one you chose first. When it doesn't come in time, or can't speak their language, or there's no internet, the device's own.
import { baseOf, ENGLISH } from '../languages.ts'
import type { Lost } from './kinds.ts'
import { VOICE } from './numbers.ts'

export type Spoken =
  | 'said'
  | /** The browser wants a press on the page first. */ 'press'
  | /** Nothing here speaks this language. */ 'cannot'
  | 'stopped'
  | /** It may say something else in their language, so nobody said it. */ 'doubt'
export type SayNews = {
  /** The sentence's own name. Said once more, it still has the same one. */ line?: string
  /** They've looked at it in the other language, and want it said. */ isSure?: boolean
  /** The first of it can be heard. */ begins: () => void
  /** How many letters of it have been said. */ upTo: (letters: number) => void
  /** It was put into their language on the way. */ turned?: (into: { words: string; lost?: Lost | undefined }) => void
}
export type Voice = {
  /** Something here speaks this language. */
  can: (language: string) => Promise<boolean>
  /** One after the other. Whoever calls waits for the one before. `loud`: over people who are talking, for the how manieth time. */
  say: (words: string, language: string, news: SayNews, loud?: number) => Promise<Spoken>
  /** In the middle of a press: from then on this page may speak. */
  wake: () => void
  /** Another voice was chosen: it's tried at once. */
  anew: () => void
  stop: () => void
  close: () => void
}

const speaker = () => (typeof speechSynthesis === 'undefined' ? undefined : speechSynthesis)
let known: Promise<SpeechSynthesisVoice[]> | undefined
/** The list comes a moment after it's asked for. */
const voices = () =>
  (known ??= new Promise((done) => {
    const its = speaker(),
      now = its?.getVoices() ?? []
    if (now.length || !its) return done(now)
    const come = () => done(its.getVoices())
    its.addEventListener('voiceschanged', come, { once: true })
    setTimeout(come, 1_000)
  }))
/** One that lives on this device doesn't stop in the middle of a long sentence, and works without internet. */
async function voiceFor(language: string) {
  const all = (await voices()).filter(({ lang }) => baseOf(lang.replace('_', '-')).toLowerCase() === baseOf(language)),
    its = (one: SpeechSynthesisVoice) =>
      (one.localService ? 4 : 0) + (one.default ? 2 : 0) + (one.lang.replace('_', '-') === language ? 1 : 0)
  return all.toSorted((a, b) => its(b) - its(a))[0]
}
const canSay = async (language: string) => baseOf(language) === ENGLISH || Boolean(await voiceFor(language))

/** How far it is, when nobody tells: a number takes longer to say than its letters, and a full stop is a breath. */
function pacer(words: string) {
  const weights = [...words].map((one) =>
      /\d/.test(one) ? 3 : /[.?!]/.test(one) ? 6 : /[,;:]/.test(one) ? 4 : /\s/.test(one) ? 0.6 : 1,
    ),
    all = weights.reduce((sum, one) => sum + one, 0)
  return (part: number) => {
    let left = part * all,
      at = 0
    while (at < weights.length && left > 0) left -= weights[at++]!
    return at
  }
}
/** A moment of nothing, played in the middle of a press. From then on the page may speak by itself. */
const SILENCE = 'UklGRigAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQQAAACAgICA'
const silence = () =>
  URL.createObjectURL(new Blob([Uint8Array.from(atob(SILENCE), (one) => one.codePointAt(0)!)], { type: 'audio/wav' }))
const asPress = (error: unknown): Spoken =>
  error instanceof DOMException && error.name === 'NotAllowedError' ? 'press' : 'cannot'

/** The chosen voice, when it comes in time. It only speaks English. When it doesn't come, it isn't waited for again and again. */
export type Sound = (words: string) => Promise<Blob>
export function theChosen(sound: Sound) {
  let ownUntil = 0
  return {
    async get(words: string, language: string) {
      if (baseOf(language) !== ENGLISH || performance.now() < ownUntil || !navigator.onLine) return undefined
      const its = await Promise.race([
        sound(words).catch(() => undefined),
        new Promise<undefined>((late) => {
          setTimeout(late, VOICE.waitsMs)
        }),
      ])
      if (!its) ownUntil = performance.now() + VOICE.staysMs
      return its
    },
    anew() {
      ownUntil = 0
    },
  }
}

/** The same words, louder than any speaker setting makes them: what's quiet in it comes up, and nothing goes over the top. */
async function louder(sound: Blob, asked: number): Promise<Blob> {
  const times = VOICE.louder[Math.min(asked, VOICE.louder.length) - 1]!
  try {
    const all = await new OfflineAudioContext(1, 1, 44_100).decodeAudioData(await sound.arrayBuffer()),
      from = all.getChannelData(0),
      file = new DataView(new ArrayBuffer(44 + from.length * 2))
    const letters = (at: number, words: string) =>
      [...words].forEach((one, i) => file.setUint8(at + i, one.codePointAt(0)!))
    letters(0, 'RIFF')
    file.setUint32(4, 36 + from.length * 2, true)
    letters(8, 'WAVEfmt ')
    file.setUint32(16, 16, true)
    file.setUint16(20, 1, true)
    file.setUint16(22, 1, true)
    file.setUint32(24, all.sampleRate, true)
    file.setUint32(28, all.sampleRate * 2, true)
    file.setUint16(32, 2, true)
    file.setUint16(34, 16, true)
    letters(36, 'data')
    file.setUint32(40, from.length * 2, true)
    from.forEach((one, i) => file.setInt16(44 + i * 2, Math.tanh(one * times) * 32_000, true))
    return new Blob([file], { type: 'audio/wav' })
  } catch {
    return sound
  }
}

export function newVoice({ sound }: { sound: Sound }): Voice {
  const audio = new Audio(),
    its = theChosen(sound)
  let turn = 0,
    stopNow: (() => void) | undefined

  async function chosen(
    words: string,
    language: string,
    news: SayNews,
    isOver: () => boolean,
    loud: number,
  ): Promise<Spoken | undefined> {
    const plain = await its.get(words, language),
      got = plain && loud ? await louder(plain, loud) : plain
    if (isOver()) return 'stopped'
    if (!got) return undefined
    const address = URL.createObjectURL(got),
      at = pacer(words),
      done = Promise.withResolvers<Spoken>()
    let frame = 0
    const step = () => {
      frame = requestAnimationFrame(step)
      if (audio.duration > 0) news.upTo(at(audio.currentTime / audio.duration))
    }
    const ended = () => done.resolve('said'),
      broke = () => done.resolve('cannot')
    audio.addEventListener('ended', ended)
    audio.addEventListener('error', broke)
    stopNow = () => {
      audio.pause()
      done.resolve('stopped')
    }
    audio.src = address
    try {
      await audio.play()
      if (!isOver()) {
        news.begins()
        step()
      }
    } catch (error) {
      const is = isOver() ? 'stopped' : asPress(error)
      // Empty again, so the press that comes can wake it.
      if (is === 'press') audio.removeAttribute('src')
      done.resolve(is)
    }
    try {
      return await done.promise
    } finally {
      cancelAnimationFrame(frame)
      audio.removeEventListener('ended', ended)
      audio.removeEventListener('error', broke)
      URL.revokeObjectURL(address)
    }
  }

  async function own(words: string, language: string, news: SayNews, isOver: () => boolean): Promise<Spoken> {
    const mouth = speaker(),
      voice = await voiceFor(language)
    if (!mouth || (!voice && baseOf(language) !== ENGLISH)) return 'cannot'
    if (isOver()) return 'stopped'
    const done = Promise.withResolvers<Spoken>(),
      one = new SpeechSynthesisUtterance(words),
      at = pacer(words)
    if (voice) one.voice = voice
    one.lang = voice?.lang ?? language
    let frame = 0,
      isTold = false,
      startedAt = 0,
      late = setTimeout(() => done.resolve('cannot'), VOICE.beginsWithinMs)
    const long = (words.length / VOICE.lettersASecond) * 1_000
    // It's known to go quiet without ever saying that it's over.
    const begins = () => {
      if (startedAt) return
      startedAt = performance.now()
      clearTimeout(late)
      late = setTimeout(() => done.resolve('said'), long * 3 + VOICE.beginsWithinMs)
      news.begins()
      step()
    }
    const step = () => {
      if (isTold) return
      frame = requestAnimationFrame(step)
      news.upTo(at(Math.min(0.96, (performance.now() - startedAt) / long)))
    }
    one.addEventListener('start', begins)
    one.addEventListener('boundary', ({ name, charIndex, charLength }) => {
      if (name === 'sentence') return
      isTold = true
      news.upTo(charIndex + (charLength || (/^\S*/.exec(words.slice(charIndex))?.[0].length ?? 1)))
    })
    one.addEventListener('end', () => done.resolve('said'))
    one.addEventListener('error', ({ error }) =>
      done.resolve(
        error === 'not-allowed' ? 'press' : error === 'canceled' || error === 'interrupted' ? 'stopped' : 'cannot',
      ),
    )
    stopNow = () => {
      mouth.cancel()
      done.resolve('stopped')
    }
    mouth.speak(one)
    try {
      return await done.promise
    } finally {
      clearTimeout(late)
      cancelAnimationFrame(frame)
    }
  }

  const stop = () => {
    turn += 1
    stopNow?.()
    stopNow = undefined
  }
  return {
    can: canSay,
    async say(words, language, news, loud = 0) {
      const mine = ++turn,
        isOver = () => mine !== turn,
        got = await chosen(words, language, news, isOver, loud)
      const is = got === undefined || got === 'cannot' ? await own(words, language, news, isOver) : got
      if (is === 'said') news.upTo(words.length)
      return isOver() ? 'stopped' : is
    },
    wake() {
      if (audio.src) return
      const none = silence()
      audio.src = none
      void audio
        .play()
        .catch(() => {
          if (audio.src === none) audio.removeAttribute('src')
        })
        .finally(() => URL.revokeObjectURL(none))
    },
    anew: its.anew,
    stop,
    close() {
      stop()
      audio.removeAttribute('src')
    },
  }
}

/** Where a voice comes out that isn't this page's speaker: in a call, in Kakite's own microphone. */
/** For what nobody can answer: a video, a voice message. */
export const NO_VOICE: Voice = {
  can: async () => false,
  say: async () => 'cannot',
  wake() {},
  anew() {},
  stop() {},
  close() {},
}

export type Plays = {
  say: (it: {
    id: string
    words: string
    language: string
    /** The chosen voice. Without it, this computer says it itself. */ sound?: Uint8Array
  }) => void
  stop: () => void
  can: (language: string) => Promise<boolean>
  hear: (
    news: (it: { id: string; is: 'begins' | 'said' | 'stopped' | 'cannot'; /** All of it. */ seconds: number }) => void,
  ) => () => void
  /** Whoever it's for can hear it. Until then it waits. */
  isHeard: () => boolean
}
export function newVoiceInto({ sound, plays }: { sound: Sound; plays: Plays }): Voice {
  const chosen = theChosen(sound)
  let turn = 0,
    stopNow: (() => void) | undefined
  const stop = () => {
    turn += 1
    plays.stop()
    stopNow?.()
  }
  return {
    can: plays.can,
    async say(words, language, news, loud = 0) {
      const mine = ++turn,
        isOver = () => mine !== turn,
        id = crypto.randomUUID()
      if (!plays.isHeard()) return 'press'
      // Cut off because nobody could hear it any more isn't said.
      const ends = (): Spoken => (plays.isHeard() ? 'stopped' : 'press'),
        plain = await chosen.get(words, language),
        its = plain && loud ? await louder(plain, loud) : plain,
        bytes = its && new Uint8Array(await its.arrayBuffer())
      if (isOver()) return ends()
      if (!plays.isHeard()) return 'press'
      const at = pacer(words),
        done = Promise.withResolvers<Spoken>()
      let frame = 0,
        late = setTimeout(() => done.resolve('cannot'), VOICE.beginsWithinMs)
      const quiet = plays.hear((it) => {
        if (it.id !== id) return
        if (it.is !== 'begins') return done.resolve(it.is)
        const began = performance.now(),
          long = Math.max(0.1, it.seconds) * 1_000
        clearTimeout(late)
        // The Mac says when it's over. This is only for when it doesn't.
        late = setTimeout(() => done.resolve('said'), long + VOICE.beginsWithinMs)
        const step = () => {
          frame = requestAnimationFrame(step)
          news.upTo(at(Math.min(1, (performance.now() - began) / long)))
        }
        news.begins()
        step()
      })
      stopNow = () => done.resolve('stopped')
      plays.say({ id, words, language, ...(bytes && { sound: bytes }) })
      try {
        const is = await done.promise
        if (is === 'said') news.upTo(words.length)
        return isOver() ? ends() : is
      } finally {
        clearTimeout(late)
        cancelAnimationFrame(frame)
        quiet()
      }
    },
    wake() {},
    anew: chosen.anew,
    stop,
    close: stop,
  }
}
