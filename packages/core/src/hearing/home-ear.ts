// The ear that stays open at home. It says what each moment sounded like, and somebody else decides what that was. No sound leaves this device, and none is kept.
import { Fault } from '../faults.ts'
import type { SoundLook } from './known-sounds.ts'
import { openRoom } from './mic.ts'
import { HEARS, HOME } from './numbers.ts'
import type { SoundNews, SoundOrder } from './sounds.worker.ts'
import { listenTo } from './voices.ts'

export type HomeEar = { close: () => void }
type Told = {
  looks: (look: SoundLook) => void
  /** The sound itself, 16,000 numbers a second, for the Mac's own hearing. */
  pieces?: (sound: Float32Array) => void
  /** From now on it hears. A page nobody has pressed anything on may not yet. */
  hears: (is: boolean) => void
  /** It's over, and nobody closed it. */
  gone: (why: Fault) => void
}

/** `lesson`: closer looks, and the quiet moments too. */
export async function openHomeEar({ looks, pieces, hears, gone }: Told, lesson = false): Promise<HomeEar> {
  const room = await openRoom(),
    track = room.getAudioTracks()[0],
    worker = new Worker(new URL('./sounds.worker.ts', import.meta.url), { type: 'module', name: 'sounds' })
  let isOver = false,
    isReady = false,
    isHearing = false,
    lastAt = 0,
    stopsSound: (() => void) | undefined,
    watch: ReturnType<typeof setInterval> | undefined
  const close = () => {
    isOver = true
    clearInterval(watch)
    stopsSound?.()
    worker.terminate()
    track?.removeEventListener('ended', unplugged)
    for (const one of room.getTracks()) one.stop()
  }
  const over = (why: Fault) => {
    if (isOver) return
    close()
    gone(why)
  }
  const unplugged = () => over(new Fault('mic-gone')),
    put = (is: boolean) => {
      if (is !== isHearing) {
        isHearing = is
        hears(is)
      }
    }
  track?.addEventListener('ended', unplugged)
  worker.addEventListener('error', ({ message }) => over(new Fault('cant-listen', message)))
  worker.addEventListener('message', ({ data }: MessageEvent<SoundNews>) => {
    if (isOver) return
    if (data.now === 'broken') return over(new Fault('cant-listen', data.why))
    if (data.now === 'ready') isReady = true
    else looks(data.look)
  })
  worker.postMessage({
    files: location.origin,
    everyMs: lesson ? HOME.lessonEveryMs : HOME.everyMs,
    all: lesson,
  } satisfies SoundOrder)
  try {
    stopsSound = await listenTo(room, (sound) => {
      if (isOver) return
      lastAt = performance.now()
      pieces?.(sound)
      const its = Float32Array.from(sound)
      worker.postMessage({ sound: its, end: lastAt } satisfies SoundOrder, [its.buffer])
    })
  } catch (error) {
    close()
    throw new Fault('cant-listen', error)
  }
  if (isOver) {
    stopsSound()
    return { close }
  }
  // Muted, asleep, or never woken by a press: then no sound comes at all, not even silence.
  watch = setInterval(() => put(isReady && performance.now() - lastAt < HEARS.silentMs), 500)
  return { close }
}
