// The picture an app has on this Mac. It's asked for when it's shown, so nothing waits for it.
import { nativeImage } from 'electron'

const SIZE = { width: 128, height: 128 }
const had = new Map<string, Promise<string>>()
/** Empty when the Mac has none. */
export function iconAt(path: string): Promise<string> {
  const known = had.get(path)
  if (known) return known
  const icon = nativeImage.createThumbnailFromPath(path, SIZE).then(
    (one) => one.toDataURL(),
    () => '',
  )
  had.set(path, icon)
  return icon
}
