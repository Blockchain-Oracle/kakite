// The microphone, and how loud the room is. Nothing is recorded: the sound goes to whoever hears it, and is gone.
import { Fault } from '../faults.ts'
import { browserHears } from './browser.ts'
import { isPhone, sharesMic } from './ear.ts'
import { LEVEL } from './numbers.ts'
import { listenTo, type GivesSound } from './voices.ts'

/** Where the sound of a talk comes from. In a call it's another app, and then there's no track of ours. */
export type Mic = {
  track?: MediaStreamTrack | undefined
  /** 0 to 1. Nothing, as long as nobody can know. */
  level: () => number | undefined
  /** For telling voices apart, on this device. */
  sound: GivesSound
  openRaw: () => Promise<void>
  rawLevel: () => number | undefined
  /** What it gives back stops listening for that. */
  gone: (then: () => void) => () => void
  close: () => void
}
/** A sound of so many decibels under full, from a silent room to somebody shouting. */
export const levelOf = (decibels: number) => Math.min(1, Math.max(0, (decibels - LEVEL.from) / (LEVEL.to - LEVEL.from)))

const FAULT_OF: Record<string, 'mic-off' | 'mic-none' | 'mic-taken'> = {
  NotAllowedError: 'mic-off',
  SecurityError: 'mic-off',
  NotFoundError: 'mic-none',
  OverconstrainedError: 'mic-none',
  NotReadableError: 'mic-taken',
  AbortError: 'mic-taken',
}

/** 0 is a silent room, 1 is somebody shouting into it. */
function meter(sound: MediaStream) {
  const context = new AudioContext(),
    look = context.createAnalyser(),
    seen = new Float32Array((look.fftSize = 1_024))
  context.createMediaStreamSource(sound).connect(look)
  // A page nobody has pressed anything on may not listen to its own microphone either. The first press wakes it.
  const wake = () => {
    void context.resume().catch(() => {})
  }
  for (const what of ['pointerdown', 'keydown']) document.addEventListener(what, wake)
  wake()
  return {
    /** Nothing, as long as nobody can know. */
    now() {
      if (context.state !== 'running') return undefined
      look.getFloatTimeDomainData(seen)
      const loud = 20 * Math.log10(Math.sqrt(seen.reduce((sum, one) => sum + one * one, 0) / seen.length) || 1e-9)
      return levelOf(loud)
    },
    close() {
      for (const what of ['pointerdown', 'keydown']) document.removeEventListener(what, wake)
      void context.close().catch(() => {})
    },
  }
}

const open = async (audio: MediaTrackConstraints) =>
  navigator.mediaDevices.getUserMedia({ audio }).catch((error: unknown) => {
    throw new Fault(FAULT_OF[error instanceof DOMException ? error.name : ''] ?? 'mic-taken', error)
  })

/** The room as it is. What a call takes out as noise is exactly a knock, a bell and a kettle. */
export async function openRoom(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Fault('mic-none')
  return open({ echoCancellation: false, noiseSuppression: false, autoGainControl: false })
}

/** A sound of this page, heard like a microphone: a tab they share, or a file that plays. Nothing of the room is in it. */
export function micOfSound(sound: MediaStream): Mic & { track: MediaStreamTrack } {
  const [track] = sound.getAudioTracks()
  if (!track) throw new Fault('mic-none')
  const level = meter(sound),
    stops = new Set<() => void>()
  let isOver = false
  return {
    track,
    level: level.now,
    sound(take, cannot) {
      let isStopped = false,
        close: (() => void) | undefined
      void listenTo(sound, (piece) => {
        if (!isStopped) take(piece)
      }).then(
        (its) => {
          if (isStopped || isOver) its()
          else {
            close = its
            stops.add(its)
          }
        },
        (error: unknown) => {
          console.error('Voices can’t be told apart here.', error)
          if (!isStopped) cannot()
        },
      )
      return () => {
        isStopped = true
        if (close && stops.delete(close)) close()
      }
    },
    openRaw: async () => {},
    rawLevel: () => undefined,
    /** It was unplugged. What it gives back stops listening for that. */
    gone(then: () => void) {
      track.addEventListener('ended', then, { once: true })
      return () => track.removeEventListener('ended', then)
    },
    close() {
      isOver = true
      for (const one of sound.getTracks()) one.stop()
      for (const stop of stops) stop()
      stops.clear()
      level.close()
    },
  }
}

/** `isSent`: somebody else writes it down, so this browser's own hearing doesn't need the microphone. */
export async function openMic(isSent = false): Promise<Mic> {
  // Without an address that starts with https there's nothing to ask.
  if (!navigator.mediaDevices?.getUserMedia) throw new Fault('mic-none')
  // What the voice says for you must not come back as something they said.
  const sound = await open({ echoCancellation: true, noiseSuppression: true, autoGainControl: true }),
    track = sound.getAudioTracks()[0]
  if (!track) throw new Fault('mic-none')
  if (!isSent && browserHears() && !(await sharesMic())) {
    // They said yes, and that's all it was for: the browser listens by itself now, and we let go.
    track.stop()
    return {
      level: () => undefined,
      sound: (_, cannot) => {
        cannot()
        return () => {}
      },
      openRaw: async () => {},
      rawLevel: () => undefined,
      gone: () => () => {},
      close() {},
    }
  }
  /** The same microphone with nothing taken out, so it can be heard whether the voice really came out of the speaker. */
  let raw: { sound: MediaStream; level: ReturnType<typeof meter> } | undefined,
    isOver = false
  const its = micOfSound(sound)
  return {
    ...its,
    /** Only where a second look at the same microphone doesn't silence the first: in Safari it does, and a phone has only one way in. */
    async openRaw() {
      if (raw || isOver || isPhone() || !('chrome' in globalThis)) return
      const more = await open({
        deviceId: track.getSettings().deviceId ?? '',
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      }).catch(() => undefined)
      if (!more) return
      if (isOver) {
        for (const one of more.getTracks()) one.stop()
        return
      }
      raw = { sound: more, level: meter(more) }
    },
    rawLevel: () => raw?.level.now(),
    close() {
      isOver = true
      its.close()
      for (const one of raw?.sound.getTracks() ?? []) one.stop()
      raw?.level.close()
    },
  }
}
