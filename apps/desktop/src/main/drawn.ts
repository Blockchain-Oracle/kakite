// How a file looks, as the Finder shows it. The Mac draws it in a program of its own, so nothing in the file runs in here.
import { nativeImage } from 'electron'

/** How big its first page is drawn, and how clear. */
const LOOK = { width: 1200, height: 1200 },
  CLEAR = 82
/** Without the rest of the memory it lies in. */
export const alone = (bytes: Buffer) => new Uint8Array(bytes).buffer
export const drawn = (path: string, size = LOOK) =>
  nativeImage.createThumbnailFromPath(path, size).then(
    (it) => {
      const looks = it.toJPEG(CLEAR)
      return looks.length ? alone(looks) : undefined
    },
    () => undefined,
  )
