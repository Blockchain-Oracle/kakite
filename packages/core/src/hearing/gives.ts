// The sound of this page, piece by piece, for whoever on this device needs it: telling voices apart, and hearing a sentence again.
import { RATE } from './heights.ts'
import { VOICE_FILES } from './voice-files.ts'

/** What hands over its sound: 16,000 numbers a second, from -1 to 1. What it gives back stops that. */
export type GivesSound = (
  take: (sound: Float32Array) => void,
  /** Not on this device. */ cannot: () => void,
) => () => void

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

/** For several at once. The first one who wants it opens it, and the last one who goes closes it. */
export function givesOf(sound: MediaStream): GivesSound {
  const takers = new Map<object, Parameters<GivesSound>>()
  let closes: Promise<(() => void) | undefined> | undefined
  const opens = () =>
    listenTo(sound, (piece) => {
      for (const [take] of takers.values()) take(piece)
    }).catch((error: unknown) => {
      console.error('This sound can’t be listened to here.', error)
      for (const [, cannot] of takers.values()) cannot()
      return undefined
    })
  return (...one) => {
    const mine = {}
    takers.set(mine, one)
    closes ??= opens()
    return () => {
      takers.delete(mine)
      if (takers.size) return
      void closes?.then((close) => close?.())
      closes = undefined
    }
  }
}
