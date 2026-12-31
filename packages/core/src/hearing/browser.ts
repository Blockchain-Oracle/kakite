// The browser's own hearing. It costs nothing, and it has its moods: it stops by itself, a phone calls every draft final, and it never says how sure it is.
import { Fault } from '../faults.ts'
import { ENGLISH } from '../languages.ts'
import type { Ear, EarOptions } from './ear.ts'
import { HEAR } from './numbers.ts'

type Result = ArrayLike<{ transcript: string; confidence: number }> & { isFinal: boolean }
type Recognition = EventTarget & {
  lang: string
  continuous: boolean
  interimResults: boolean
  start: (track?: MediaStreamTrack) => void
  abort: () => void
}
const itsClass = () => {
  const here = globalThis as {
    SpeechRecognition?: new () => Recognition
    webkitSpeechRecognition?: new () => Recognition
  }
  return here.SpeechRecognition ?? here.webkitSpeechRecognition
}
export const browserHears = () => typeof window !== 'undefined' && itsClass() !== undefined

/** English is written the way most people write numbers: 14.50. */
const asked = (language: string) => (language === ENGLISH ? 'en-US' : language)
/** Its own marks for "the end" come through now and then. */
const clean = (words: string) =>
  words
    .replaceAll(/<\/?\w*>/g, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim()

export function browserEar({ track, language, hears, sound, lost, back }: EarOptions): Ear {
  const Its = itsClass(),
    isAndroid = /Android/.test(navigator.userAgent)
  // On an older Android it takes the microphone itself, and nothing else may hold it.
  if (!Its || (!track && !isAndroid)) throw new Fault('cant-hear')
  let isOver = false,
    turn = 0,
    tries = 0,
    isLost = false,
    now: Recognition | undefined,
    later: ReturnType<typeof setTimeout> | undefined,
    hearsAgain: ReturnType<typeof setTimeout> | undefined

  const isBack = () => {
    if (!isLost) return
    isLost = false
    back()
  }
  /** Nobody waits for a try that comes later, when the internet is here now. */
  const online = () => {
    if (!isLost || isOver) return
    tries = 0
    drop()
    start()
  }
  addEventListener('online', online)
  const ends = () => {
    isOver = true
    clearTimeout(later)
    clearTimeout(hearsAgain)
    removeEventListener('online', online)
  }
  const stop = (why: Fault) => {
    ends()
    lost(why)
  }
  function start() {
    clearTimeout(later)
    clearTimeout(hearsAgain)
    if (isOver) return
    const mine = new Its!(),
      name = `${++turn}`,
      startedAt = performance.now()
    /** Finished sentences have been handed over. What was only a draft when it stopped is all there'll ever be of it. */
    let given = 0,
      draft = '',
      trouble: Fault | undefined,
      isNetwork = false
    now = mine
    mine.lang = asked(language)
    // A phone stops after every pause whatever it's told, and gives each word again and again when it's told not to.
    mine.continuous = !isAndroid
    mine.interimResults = true
    const isMine = () => now === mine && !isOver
    mine.addEventListener('result', (event) => {
      if (!isMine()) return
      isBack()
      const all = Array.from((event as Event & { results: ArrayLike<Result> }).results),
        isDone = (one: Result) => one.isFinal && !(isAndroid && one[0]?.confidence === 0)
      const finals = all.filter(isDone)
      // It ends some with nothing, when it isn't sure after all. Somebody was really talking 13 times out of 13, so what it had stays, and is marked.
      for (const one of finals.slice(given)) {
        const words = clean(one[0]?.transcript ?? ''),
          id = `${name}.${given}`
        if (words) hears({ id, words, isFinal: true })
        else if (draft) hears({ id, words: draft, isFinal: true, isUnclear: true })
        given += 1
        draft = ''
      }
      const words = clean(
        all
          .filter((one) => !isDone(one))
          .map((one) => one[0]?.transcript ?? '')
          .join(' '),
      )
      if (words && words !== draft) {
        draft = words
        hears({ id: `${name}.${given}`, words, isFinal: false })
      }
    })
    mine.addEventListener('speechstart', () => {
      if (isMine()) sound(true)
    })
    mine.addEventListener('speechend', () => {
      if (isMine()) sound(false)
    })
    mine.addEventListener('error', (event) => {
      const why = (event as Event & { error?: string }).error
      if (why === 'not-allowed') trouble = new Fault('mic-off')
      if (why === 'service-not-allowed') trouble = new Fault('cant-hear')
      if (why === 'language-not-supported') trouble = new Fault('cant-hear-that')
      isNetwork ||= why === 'network' || why === 'audio-capture'
    })
    mine.addEventListener('end', () => {
      if (!isMine()) return
      sound(false)
      if (draft) hears({ id: `${name}.${given}`, words: draft, isFinal: true })
      if (trouble) return stop(trouble)
      // A room where nobody says anything ends it, too, and that's no trouble.
      tries = performance.now() - startedAt > HEAR.livedMs || given || draft ? 0 : tries + 1
      if (isNetwork && tries >= HEAR.toldAfter && !isLost) {
        isLost = true
        lost(new Fault(navigator.onLine ? 'hears-nothing' : 'no-internet'))
      }
      later = setTimeout(start, HEAR.againAfterMs[Math.min(tries, HEAR.againAfterMs.length - 1)])
    })
    if (isLost && navigator.onLine)
      hearsAgain = setTimeout(() => {
        if (isMine() && !isNetwork) isBack()
      }, HEAR.backAfterMs)
    try {
      if (track) mine.start(track)
      else mine.start()
    } catch {
      tries += 1
      later = setTimeout(start, HEAR.againAfterMs.at(-1))
    }
  }
  function drop() {
    const was = now
    now = undefined
    try {
      was?.abort()
    } catch {
      /* it never began */
    }
  }
  start()
  return {
    lateMs: HEAR.lateMs,
    again() {
      if (isOver) return
      drop()
      clearTimeout(later)
      later = setTimeout(start, HEAR.afterVoiceMs)
    },
    close() {
      ends()
      drop()
    },
  }
}
