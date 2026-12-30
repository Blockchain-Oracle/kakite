// The page's side of telling voices apart. The talk never waits for it: without it, nobody has a name, and everything else is the same.
// All of it happens on this device, and it's gone when the talk ends.
import { isRaised, type Effort } from './effort.ts'
import { RATE } from './heights.ts'
import { EFFORT, LISTENS, WHO } from './numbers.ts'
import type { HeardSound, SoundName } from './sounds.ts'
import { VOICE_FILES } from './voice-files.ts'
import type { Listened, VoiceOrder } from './voices.worker.ts'
import { newWho } from './who.ts'

/** What hands over its sound: 16,000 numbers a second, from -1 to 1. What it gives back stops that. */
export type GivesSound = (take: (sound: Float32Array) => void) => () => void
export type Voices = ReturnType<typeof newVoices>
/** Nothing of a page's own thread is needed for it, so a busy page loses none of it. */
export async function listenTo(sound: MediaStream, take: (sound: Float32Array) => void) {
  // The browser itself makes it the size the models know.
  const context = new AudioContext({ sampleRate: RATE })
  const wake = () => { void context.resume().catch(() => {}) }, presses = ['pointerdown', 'keydown'] as const
  const close = () => { for (const what of presses) document.removeEventListener(what, wake); void context.close().catch(() => {}) }
  try {
    await context.audioWorklet.addModule(`${location.origin}${VOICE_FILES}/listener.js`)
    const its = new AudioWorkletNode(context, 'listener', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' })
    its.port.addEventListener('message', ({ data }: MessageEvent<Float32Array>) => take(data))
    its.port.start()
    context.createMediaStreamSource(sound).connect(its)
  } catch (error) { close(); throw error }
  // A page nobody has pressed anything on may not listen yet.
  for (const what of presses) document.addEventListener(what, wake)
  wake()
  return close
}

/** `isHere`: its files came with the app. `changed`: it may know better now who said what. */
export function newVoices({ changed, isHere = false }: { changed: () => void; isHere?: boolean }) {
  const who = newWho(), sounds: (HeardSound & { at: number })[] = [], efforts = new Map<number, (Effort & { at: number })[]>()
  let worker: Worker | undefined, state: 'off' | 'coming' | 'on' | /** This device can't keep up. */ 'slow' = 'off', clock = 0, isHushed = false, isOver = false, waits: { sound: Float32Array; end: number }[] = []

  const off = (is: 'off' | 'slow') => { worker?.terminate(); worker = undefined; state = is; waits = []; isOver = true; changed() }
  function start() {
    state = 'coming'
    worker = new Worker(new URL('./voices.worker.ts', import.meta.url), { type: 'module', name: 'voices' })
    worker.addEventListener('error', ({ message }) => { console.error('Voices can’t be told apart here.', message); off('off') })
    worker.addEventListener('message', ({ data }: MessageEvent<Listened>) => {
      if (isOver) return
      if (data.now === 'broken') { console.error('Voices can’t be told apart here.', data.why); return off('off') }
      if (data.now === 'slow') return off('slow')
      if (data.now === 'ready') { state = 'on'; for (const one of waits) give(one); waits = []; return }
      if (data.now === 'sounds') { for (const one of data.heard) sounds.push({ ...one, at: data.at }); while (sounds.length > MOST_SOUNDS) sounds.shift() } else {
        const are = who.look(data.look)
        // As long as there's one voice, nobody has to be known to be compared with themselves.
        data.efforts.forEach((effort, voice) => { const id = are[voice]; if (!effort || id === undefined) return; const its = efforts.get(id) ?? []; its.push({ ...effort, at: data.look.end }); if (its.length > MOST_EFFORTS) its.shift(); efforts.set(id, its) })
      }
      changed()
    })
    worker.postMessage({ files: location.origin, isHere } satisfies VoiceOrder)
  }
  const give = (one: { sound: Float32Array; end: number }) => worker?.postMessage(one satisfies VoiceOrder, [one.sound.buffer])

  return {
    get state() { return state },
    take(sound: Float32Array) {
      if (isOver) return
      const long = (sound.length / RATE) * 1_000, now = performance.now()
      // It comes in bursts when the page is busy. Said one after the other, it was still heard one after the other.
      clock = Math.abs(now - clock - long) < BURST_MS ? clock + long : now
      const one = { sound: isHushed ? new Float32Array(sound.length) : Float32Array.from(sound), end: clock }
      if (!worker) start()
      if (state === 'on') return give(one)
      waits.push(one)
      if (waits.length * long > WHO.windowMs) waits.shift()
    },
    /** Our own voice is in the room, and it's nobody's. */
    hush(is: boolean) { isHushed = is },
    /** Everybody there is, as soon as there's more than one. */
    get people() { return who.people },
    get upTo() { return who.upTo },
    at: who.at.bind(who),
    stretches: who.stretches,
    together: who.together,
    now: who.now,
    told: who.told,
    was(from: number, to: number, id: number | undefined) { const is = who.was(from, to, id); changed(); return is },
    same(keeps: number, goes: number) { who.same(keeps, goes); changed() },
    sounds: (name: SoundName, from: number, to: number) => sounds.filter((one) => one.name === name && one.at > from && one.at < to).map(({ at }) => at),
    /** They're louder than they usually are. */
    isRaised(from: number, to: number, id: number | undefined) {
      if (who.together(from, to) > EFFORT.mostTogetherMs) return false
      const its = [...efforts].filter(([one]) => id === undefined || who.now(one) === id).flatMap(([, all]) => all).toSorted((a, b) => a.at - b.at), isIn = ({ at }: { at: number }) => at > from && at < to + LISTENS.everyMs[0]
      const now = its.filter(isIn)
      return now.length >= EFFORT.leastLooks && isRaised(now, its.filter((one) => !isIn(one)))
    },
    close() { isOver = true; worker?.terminate(); worker = undefined; waits = [] },
  }
}
const MOST_SOUNDS = 400, MOST_EFFORTS = 60, BURST_MS = 400
