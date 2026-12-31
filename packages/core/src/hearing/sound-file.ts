// A voice message or a video they give Kakite, on a device that can't hear it by itself. Only the sound that plays leaves the device: the picture, any other sound in the file, its title and its cover are taken out here first.
// Nothing is made anew when it doesn't have to be, so a minute of a voice message stays about as small as it came.
import { Fault } from '../faults.ts'
import type { SoundType } from '../signing/contract.ts'
import { RATE } from './heights.ts'

const cutter = () =>
  import('mediabunny').catch(() => {
    throw new Fault('no-internet')
  })

export type OnlySound = {
  seconds: number
  /** Made when it's really wanted. */ cut: () => Promise<{ sound: Blob; type: SoundType }>
}
/** Nothing: there's no sound with it. */
export async function soundIn(file: Blob): Promise<OnlySound | undefined> {
  const {
    ALL_FORMATS,
    BlobSource,
    BufferTarget,
    Conversion,
    Input,
    Mp3OutputFormat,
    Mp4OutputFormat,
    OggOutputFormat,
    Output,
    WavOutputFormat,
  } = await cutter()
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS }),
    track = await input.getPrimaryAudioTrack().catch((cause: unknown) => {
      throw new Fault('film-unreadable', cause)
    })
  if (!track) return undefined
  const [seconds, codec] = await Promise.all([track.computeDuration(), track.getCodec()])
  return {
    seconds,
    async cut() {
      const [format, type] =
        codec === 'opus' || codec === 'vorbis'
          ? ([new OggOutputFormat(), 'audio/ogg'] as const)
          : codec === 'mp3'
            ? ([new Mp3OutputFormat(), 'audio/mpeg'] as const)
            : codec === 'aac'
              ? ([new Mp4OutputFormat({ fastStart: 'in-memory' }), 'audio/mp4'] as const)
              : ([new WavOutputFormat(), 'audio/wav'] as const)
      const target = new BufferTarget()
      try {
        await (
          await Conversion.init({
            input,
            output: new Output({ format, target }),
            tags: {},
            video: { discard: true },
            audio: (one) =>
              one.id !== track.id
                ? { discard: true }
                : type === 'audio/wav'
                  ? { numberOfChannels: 1, sampleRate: RATE }
                  : {},
            showWarnings: false,
          })
        ).execute()
      } catch (cause) {
        throw new Fault('film-unreadable', cause)
      }
      if (!target.buffer) throw new Fault('film-unreadable')
      return { sound: new Blob([target.buffer], { type }), type }
    },
  }
}

/** The way the models hear it. Nothing: this browser can't open it, and Sign-Speak may still. */
export async function heardAs(file: Blob): Promise<Float32Array | undefined> {
  try {
    const its = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await file.arrayBuffer()),
      sides = Array.from({ length: its.numberOfChannels }, (_, i) => its.getChannelData(i))
    return sides.length === 1
      ? sides[0]
      : Float32Array.from(sides[0]!, (_, i) => sides.reduce((sum, one) => sum + one[i]!, 0) / sides.length)
  } catch {
    return undefined
  }
}
