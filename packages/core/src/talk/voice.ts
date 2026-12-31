// The voice that says what you sign: Sign-Speak's, and nobody else's. When it's late it's waited for. When it can't come, they read your words.
import { asFault } from '../faults.ts'
import { baseOf, ENGLISH } from '../languages.ts'
import type { Lost } from './kinds.ts'
import { VOICE } from './numbers.ts'

export type Spoken =
  | 'said'
  | /** The browser wants a press on the page first. */ 'press'
  | /** It didn't come, or doesn't speak this language. */ 'cannot'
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
  can: (language: string) => boolean
  /** One after the other. Whoever calls waits for the one before. `loud`: over people who are talking, for the how manieth time. */
  say: (words: string, language: string, news: SayNews, loud?: number) => Promise<Spoken>
  /** In the middle of a press: from then on this page may speak. */
  wake: () => void
  stop: () => void
  close: () => void
}

/** Sign-Speak's voice speaks English. */
export const canSay = (language: string) => baseOf(language) === ENGLISH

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

export type Sound = (words: string) => Promise<Blob>
/** The sound of it, or nothing when it doesn't come. It's waited for, because a voice that changes in the middle of a talk is hard to follow. */
export const inTime = (sound: Sound) => async (words: string, language: string) => {
  if (!canSay(language)) return undefined
  const late = Promise.withResolvers<undefined>(),
    timer = setTimeout(late.resolve, VOICE.waitsMs)
  const its = sound(words)
    .catch((error: unknown) => (asFault(error).again ? sound(words) : undefined))
    .catch(() => undefined)
  try {
    return await Promise.race([its, late.promise])
  } finally {
    clearTimeout(timer)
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
    get = inTime(sound)
  let turn = 0,
    stopNow: (() => void) | undefined

  async function plays(
    words: string,
    language: string,
    news: SayNews,
    isOver: () => boolean,
    loud: number,
  ): Promise<Spoken> {
    const plain = await get(words, language),
      got = plain && loud ? await louder(plain, loud) : plain
    if (isOver()) return 'stopped'
    if (!got) return 'cannot'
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
        is = await plays(words, language, news, isOver, loud)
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
  can: () => false,
  say: async () => 'cannot',
  wake() {},
  stop() {},
  close() {},
}

export type Plays = {
  say: (it: { id: string; sound: Uint8Array }) => void
  stop: () => void
  hear: (
    news: (it: { id: string; is: 'begins' | 'said' | 'stopped' | 'cannot'; /** All of it. */ seconds: number }) => void,
  ) => () => void
  /** Whoever it's for can hear it. Until then it waits. */
  isHeard: () => boolean
}
export function newVoiceInto({ sound, plays }: { sound: Sound; plays: Plays }): Voice {
  const get = inTime(sound)
  let turn = 0,
    stopNow: (() => void) | undefined
  const stop = () => {
    turn += 1
    plays.stop()
    stopNow?.()
  }
  return {
    can: canSay,
    async say(words, language, news, loud = 0) {
      const mine = ++turn,
        isOver = () => mine !== turn,
        id = crypto.randomUUID()
      if (!plays.isHeard()) return 'press'
      // Cut off because nobody could hear it any more isn't said.
      const ends = (): Spoken => (plays.isHeard() ? 'stopped' : 'press'),
        plain = await get(words, language),
        its = plain && loud ? await louder(plain, loud) : plain,
        bytes = its && new Uint8Array(await its.arrayBuffer())
      if (isOver()) return ends()
      if (!plays.isHeard()) return 'press'
      if (!bytes) return 'cannot'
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
      plays.say({ id, sound: bytes })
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
    stop,
    close: stop,
  }
}
