// What's inside a clip, read from the file itself. Runs in the browser and on our server.
import { SigningError } from './contract'

export async function measureClip(clip: Blob) {
  const { ALL_FORMATS, BlobSource, Input } = await import('mediabunny')
  const input = new Input({ source: new BlobSource(clip), formats: ALL_FORMATS })
  try {
    const [picture, sound] = await Promise.all([input.getPrimaryVideoTrack(), input.getPrimaryAudioTrack()])
    if (!picture) throw new SigningError('bad-video')
    return { seconds: await picture.computeDuration(), hasSound: sound !== null }
  } catch (cause) {
    throw cause instanceof SigningError ? cause : new SigningError('bad-video', { cause })
  }
}
