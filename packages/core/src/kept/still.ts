import { faceFrame } from '../signing/framing'

const STILL = { width: 160, height: 120, at: 0.45 } as const

/** One picture from the middle of the signing, so it can be found by eye. */
export async function stillOf(clip: Blob, type = 'image/webp') {
  const film = document.createElement('video')
  const url = URL.createObjectURL(clip)
  try {
    Object.assign(film, { muted: true, playsInline: true, preload: 'auto', src: url })
    const happens = (name: string) => new Promise<void>((resolve, reject) => {
      film.addEventListener(name, () => resolve(), { once: true })
      film.addEventListener('error', () => reject(film.error), { once: true })
    })
    await happens('loadeddata')
    // A recording made in the browser may not know its own length yet.
    const seeked = happens('seeked')
    film.currentTime = Number.isFinite(film.duration) ? film.duration * STILL.at : 1.5
    await seeked
    const canvas = document.createElement('canvas')
    const { left, top, width, height } = faceFrame({ width: film.videoWidth, height: film.videoHeight }, STILL)
    Object.assign(canvas, { width: STILL.width, height: STILL.height })
    canvas.getContext('2d')?.drawImage(film, left, top, width, height, 0, 0, STILL.width, STILL.height)
    return await new Promise<Blob | undefined>((resolve) => canvas.toBlob((blob) => resolve(blob ?? undefined), type, 0.8))
  } catch {
    return undefined
  } finally {
    film.removeAttribute('src')
    URL.revokeObjectURL(url)
  }
}
