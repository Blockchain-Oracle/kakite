// People who talk near the microphone, pretended: what they say reaches the page the way the browser's or the Mac's own hearing gives it, and whoever tells voices apart hears whose it was.
import type { MacHeard } from '@kakite/core/hearing/mac'
import type { Listened, VoiceOrder } from '@kakite/core/hearing/voices.worker'
import type { SoundName } from '@kakite/core/hearing/sounds'
import type { Outside } from '../moment.ts'

export type Talks = {
  /** Who it is: 1, 2, 3. Everybody has their own voice. */ who?: number
  /** They're in the middle of it. */ isOpen?: boolean
  /** From 0 to 1, how sure whoever hears it is of each word. */ sure?: number
  /** What it could have been too. */ others?: string[]
  /** A laugh, somewhere in it. */ with?: SoundName
  /** It says it in so much time. Without it: as fast as people talk. */ ms?: number
}
const WORD_MS = 260,
  UNSURE = 0.5,
  LOOKS_EVERY_MS = 120,
  WINDOW_MS = 10_000,
  /** So finely one look is written down. */ PIECES = 589,
  PRINT = 8,
  /** One voice, two voices: as the model numbers them. */ PAIRS: Record<string, number> = {
    '0,1': 4,
    '0,2': 5,
    '1,2': 6,
  }
const later = (ms: number) =>
  new Promise<void>((done) => {
    setTimeout(done, ms)
  })

type Result = { isFinal: boolean; 0: { transcript: string; confidence: number }; length: 1 }
const ears = new Set<Recognition>()
/** The browser's own hearing. It hears only what the moment says, and it never opens a real microphone. */
class Recognition extends EventTarget {
  results: Result[] = []
  start() {
    ears.add(this)
    setTimeout(() => {
      this.dispatchEvent(new Event('start'))
      if (navigator.onLine) return
      this.dispatchEvent(Object.assign(new Event('error'), { error: 'network' }))
      this.dispatchEvent(new Event('end'))
    })
  }
  abort() {
    ears.delete(this)
    setTimeout(() => this.dispatchEvent(new Event('end')))
  }
  stop = this.abort
  gives(transcript: string, isFinal: boolean, confidence: number) {
    const last = this.results.at(-1),
      one: Result = { isFinal, 0: { transcript, confidence }, length: 1 }
    if (last && !last.isFinal) this.results.pop()
    this.results.push(one)
    this.dispatchEvent(Object.assign(new Event('result'), { results: this.results }))
  }
}

const PIECE_MS = 100,
  A_PIECE = 1_600,
  A_SILENT_PIECE = btoa('\0'.repeat(2 * A_PIECE))
function Pieces(context: AudioContext) {
  const its = context.createGain(),
    { port1, port2 } = new MessageChannel(),
    beat = setInterval(() => {
      if (context.state === 'closed') clearInterval(beat)
      else port2.postMessage(new Float32Array(A_PIECE))
    }, PIECE_MS)
  return Object.assign(its, { port: port1 })
}
/** What hands over the microphone's sound, piece by piece. There's nothing in it, and it needs no press and no file. */
function pretendSound() {
  AudioWorklet.prototype.addModule = async () => {}
  Object.assign(window, { AudioWorkletNode: Pieces })
}

export function pretendPeople(tell: Outside['tell'], hasHearing = true) {
  const spoken: { from: number; to: number; who: number }[] = [],
    sounds: { at: number; name: SoundName }[] = []
  pretendSound()
  const its = hasHearing ? Recognition : undefined
  Object.assign(window, { SpeechRecognition: its, webkitSpeechRecognition: its })
  // A browser hears with the help of its maker's servers.
  addEventListener('offline', () => {
    for (const ear of ears) {
      ear.dispatchEvent(Object.assign(new Event('error'), { error: 'network' }))
      ear.dispatchEvent(new Event('end'))
    }
  })

  /** Whoever tells voices apart. It looks at the last ten seconds, again and again, so nobody has to talk as long here as really. */
  class Voices extends EventTarget {
    beat: ReturnType<typeof setInterval> | undefined
    says(data: Listened) {
      this.dispatchEvent(new MessageEvent('message', { data }))
    }
    postMessage(order: VoiceOrder) {
      if (!('files' in order)) return
      setTimeout(() => this.says({ now: 'ready' }))
      this.beat = setInterval(() => this.looks(), LOOKS_EVERY_MS)
    }
    looks() {
      const end = performance.now(),
        from = end - WINDOW_MS,
        lately = spoken.filter(({ to }) => to > from),
        who = [...new Set(lately.map((one) => one.who))].slice(0, 3)
      for (const one of sounds.splice(0))
        this.says({ now: 'sounds', at: one.at, heard: [{ name: one.name, sure: 0.9 }] })
      const voices = Uint8Array.from({ length: PIECES }, (_, i) => {
        const at = from + (i * WINDOW_MS) / PIECES,
          now = who.flatMap((id, voice) =>
            lately.some((one) => one.who === id && one.from <= at && at < one.to) ? [voice] : [],
          )
        return now.length > 1 ? PAIRS[now.slice(0, 2).join(',')]! : now.length ? now[0]! + 1 : 0
      })
      const prints = [0, 1, 2].map((voice) => {
        const id = who[voice]
        if (id === undefined) return undefined
        const seconds =
          lately.filter((one) => one.who === id).reduce((sum, one) => sum + Math.min(end, one.to) - one.from, 0) / 1_000
        return { seconds, is: Float32Array.from({ length: PRINT }, (_, i) => (i === id % PRINT ? 1 : 0)) }
      })
      this.says({ now: 'voices', look: { end, voices, prints }, efforts: [] })
    }
    terminate() {
      clearInterval(this.beat)
    }
  }
  const Real = window.Worker
  window.Worker = new Proxy(Real, {
    construct: (_, [address, how]: [string | URL, WorkerOptions?]) =>
      how?.name === 'voices' ? (new Voices() as unknown as Worker) : new Real(address, how),
  })

  const toMac = (what: MacHeard) => {
    tell('pageHeard', what)
    tell('heard', what)
  }
  // An app's sound comes in pieces too, and the first of them is when its voices begin to be told apart.
  setInterval(() => tell('heard', { piece: { sound: A_SILENT_PIECE } }), PIECE_MS)
  /** Every way at once: near a microphone, as a page hears it, and in another app, as the Mac does. A talk only ever listens to one of them. */
  const gives = (words: string, isFinal: boolean, sure: number, others: string[]) => {
    // A browser never says how sure it is. What it wasn't sure of it had written differently a moment ago, or in the end it gives nothing at all.
    for (const ear of ears) {
      if (isFinal) for (const other of others) for (const one of [other, words, other]) ear.gives(one, false, 0)
      ear.gives(isFinal && sure < UNSURE && !others.length ? '' : words, isFinal, sure)
    }
    toMac({ heard: { words, isFinal, pieces: [{ words, sure }], others } })
  }
  const loud = (is: boolean) => {
    for (const ear of ears) ear.dispatchEvent(new Event(is ? 'speechstart' : 'speechend'))
    toMac({ loud: { decibels: is ? -20 : -80 } })
  }
  return async (words: string, { who = 1, isOpen, sure = 0.95, others = [], with: sound, ms }: Talks = {}) => {
    const all = words.split(' '),
      each = ms ? ms / all.length : WORD_MS,
      mine = { from: performance.now(), to: performance.now() + all.length * each, who }
    spoken.push(mine)
    loud(true)
    for (let i = 1; i <= all.length; i += 1) {
      await later(each)
      gives(all.slice(0, i).join(' '), false, sure, [])
    }
    mine.to = performance.now()
    if (sound) sounds.push({ at: performance.now(), name: sound })
    if (isOpen) return
    gives(words, true, sure, others)
    loud(false)
  }
}
