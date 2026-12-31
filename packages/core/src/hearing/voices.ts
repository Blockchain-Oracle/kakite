// The page's side of telling voices apart. The talk never waits for it: without it, nobody has a name, and everything else is the same.
// All of it happens on this device, and it's gone when the talk ends.
import { isAngry } from './anger.ts'
import { isRaised, type HeardEffort } from './effort.ts'
import { RATE, SOUND_SAMPLES } from './heights.ts'
import { EFFORT, LISTENS, WHO } from './numbers.ts'
import type { HeardSound, SoundName } from './sounds.ts'
import { VOICE_FILES } from './voice-files.ts'
import type { Listened, VoiceOrder } from './voices.worker.ts'
import { newWho } from './who.ts'

/** What hands over its sound: 16,000 numbers a second, from -1 to 1. What it gives back stops that. */
export type GivesSound = (
  take: (sound: Float32Array) => void,
  /** Not on this device. */ cannot: () => void,
) => () => void
export type Voices = ReturnType<typeof newVoices>
/** Nothing of a page's own thread is needed for it, so a busy page loses none of it. */
export async function listenTo(sound: MediaStream, take: (sound: Float32Array) => void) {
  // The browser itself makes it the size the models know.
  const context = new AudioContext({ sampleRate: RATE })
  const wake = () => {
      void context.resume().catch(() => {})
    },
    presses = ['pointerdown', 'keydown'] as const
  const close = () => {
    for (const what of presses) document.removeEventListener(what, wake)
    void context.close().catch(() => {})
  }
  try {
    await context.audioWorklet.addModule(`${location.origin}${VOICE_FILES}/listener.js`)
    const its = new AudioWorkletNode(context, 'listener', {
      numberOfInputs: 1,
      numberOfOutputs: 0,
      channelCount: 1,
      channelCountMode: 'explicit',
    })
    its.port.addEventListener('message', ({ data }: MessageEvent<Float32Array>) => take(data))
    its.port.start()
    context.createMediaStreamSource(sound).connect(its)
  } catch (error) {
    close()
    throw error
  }
  // A page nobody has pressed anything on may not listen yet.
  for (const what of presses) document.addEventListener(what, wake)
  wake()
  return close
}

/** `isHere`: its files came with the app. `changed`: it may know better now who said what. `feels`: they want the guess at who's angry. */
export function newVoices({
  changed,
  feels = () => false,
  isHere = false,
}: {
  changed: () => void
  feels?: () => boolean
  isHere?: boolean
}) {
  let who = newWho()
  const sounds: (HeardSound & { at: number })[] = [],
    efforts = new Map<number, HeardEffort[]>(),
    angers: { at: number; is: number }[] = []
  let worker: Worker | undefined,
    state:
      | 'off'
      | 'coming'
      | 'on'
      | /** This device can't keep up. */ 'slow'
      | /** Something of it isn't here. It's tried again. */ 'broken' = 'off',
    clock = 0,
    isHushed = false,
    isFelt = false,
    isOver = false,
    tries = 0,
    againAt = 0,
    waits: { sound: Float32Array; end: number }[] = []

  const off = (is: 'broken' | 'slow') => {
    worker?.terminate()
    worker = undefined
    state = is
    waits = []
    tries += 1
    againAt = performance.now() + LISTENS.againAfterMs
    isOver = is === 'slow' || tries >= LISTENS.mostTries
    changed()
  }
  const broken = (why: unknown) => {
    if (isOver) return
    console.error('Voices can’t be told apart here.', why)
    off('broken')
  }
  function start() {
    state = 'coming'
    worker = new Worker(new URL('./voices.worker.ts', import.meta.url), { type: 'module', name: 'voices' })
    worker.addEventListener('error', ({ message }) => broken(message))
    worker.addEventListener('message', ({ data }: MessageEvent<Listened>) => {
      if (isOver) return
      if (data.now === 'broken') return broken(data.why)
      if (data.now === 'slow') return off('slow')
      if (data.now === 'ready') {
        state = 'on'
        for (const one of waits) give(one)
        waits = []
        return changed()
      }
      if (data.now === 'sounds') {
        for (const one of data.heard) sounds.push({ ...one, at: data.at })
        while (sounds.length > MOST_SOUNDS) sounds.shift()
        if (data.anger !== undefined && isFelt) angers.push({ at: data.at, is: data.anger })
        if (angers.length > MOST_ANGERS) angers.shift()
      } else {
        const are = who.look(data.look)
        // As long as there's one voice, nobody has to be known to be compared with themselves.
        data.efforts.forEach((effort, voice) => {
          const id = are[voice]
          if (!effort || id === undefined) return
          const its = efforts.get(id) ?? []
          its.push(effort)
          if (its.length > MOST_EFFORTS) its.shift()
          efforts.set(id, its)
        })
      }
      changed()
    })
    worker.postMessage({ files: location.origin, isHere } satisfies VoiceOrder)
    worker.postMessage({ feels: isFelt } satisfies VoiceOrder)
  }
  /** Switched off, what there was of it goes at once. */
  const looksIfFelt = () => {
    const is = feels()
    if (is === isFelt) return
    isFelt = is
    angers.length = 0
    worker?.postMessage({ feels: is } satisfies VoiceOrder)
  }
  const give = (one: { sound: Float32Array; end: number }) =>
    worker?.postMessage(one satisfies VoiceOrder, [one.sound.buffer])

  return {
    get state() {
      return state
    },
    take(sound: Float32Array) {
      if (isOver || (!worker && performance.now() < againAt)) return
      looksIfFelt()
      const long = (sound.length / RATE) * 1_000,
        now = performance.now()
      // It comes in bursts when the page is busy. Said one after the other, it was still heard one after the other.
      clock = Math.abs(now - clock - long) < BURST_MS ? clock + long : now
      const one = { sound: isHushed ? new Float32Array(sound.length) : Float32Array.from(sound), end: clock }
      if (!worker) start()
      if (state === 'on') return give(one)
      waits.push(one)
      if (waits.length * long > WHO.windowMs) waits.shift()
    },
    /** There's no way to its sound here. */
    cannot() {
      if (isOver) return
      off('broken')
      isOver = true
    },
    /** Our own voice is in the room, and it's nobody's. */
    hush(is: boolean) {
      isHushed = is
    },
    /** Everybody there is, as soon as there's more than one. */
    get people() {
      return who.people
    },
    get upTo() {
      return who.upTo
    },
    at: (from: number, to: number) => who.at(from, to),
    stretches: (from: number, to: number) => who.stretches(from, to),
    together: (from: number, to: number) => who.together(from, to),
    now: (id: number) => who.now(id),
    told: (id: number) => who.told(id),
    was(line: string, from: number, to: number, id: number | undefined) {
      const is = who.was(line, from, to, id)
      changed()
      return is
    },
    same(keeps: number, goes: number) {
      who.same(keeps, goes)
      changed()
    },
    sounds: (name: SoundName, from: number, to: number) =>
      sounds.filter((one) => one.name === name && one.at > from && one.at < to).map(({ at }) => at),
    /** They're louder than they usually are. */
    isRaised(from: number, to: number, id: number | undefined) {
      // A new voice isn't held against the one that was there before it, also when nobody has a number yet.
      const whose = id ?? who.voice(from, to)
      if (whose === undefined || who.together(from, to) > EFFORT.mostTogetherMs) return false
      const its = [...efforts]
          .filter(([one]) => who.now(one) === whose)
          .flatMap(([, all]) => all)
          .toSorted((a, b) => a.at - b.at),
        /** Most of what it was measured from is in this sentence. */ isIn = (one: HeardEffort) =>
          Math.min(one.at, to) - Math.max(one.from, from) > (one.at - one.from) / 2
      const now = its.filter(isIn)
      return (
        now.length >= EFFORT.leastLooks &&
        isRaised(
          now,
          its.filter((one) => !isIn(one)),
        )
      )
    },
    /** They sound angrier than they usually do. While two talk at once, nobody can say who. */
    isAngry(from: number, to: number, id: number | undefined) {
      const whose = id ?? who.voice(from, to)
      if (whose === undefined || who.together(from, to) > EFFORT.mostTogetherMs) return false
      const its = angers.filter(({ at }) => who.voice(at - A_MOMENT_MS, at) === whose),
        isIn = ({ at }: { at: number }) => at - A_MOMENT_MS / 2 > from && at - A_MOMENT_MS / 2 < to
      return isAngry(
        its.filter(isIn).map(({ is }) => is),
        its.filter((one) => !isIn(one)).map(({ is }) => is),
      )
    },
    /** Nothing of anybody's voice is left. */
    close() {
      isOver = true
      worker?.terminate()
      worker = undefined
      waits = []
      sounds.length = 0
      angers.length = 0
      efforts.clear()
      who = newWho()
    },
  }
}
const MOST_SOUNDS = 400,
  /** Five minutes of talk. */ MOST_ANGERS = 600,
  /** One look of the sound model. */ A_MOMENT_MS = (SOUND_SAMPLES / RATE) * 1_000,
  MOST_EFFORTS = 60,
  BURST_MS = 400
