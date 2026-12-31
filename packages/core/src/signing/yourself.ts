// You, in front of the camera: the camera itself, and the picture of you that's looked at and sent. They come and go together.
import { openCamera, type Camera } from './camera.ts'
import { openPicture, type Picture } from './picture.ts'

type Options = {
  camera: string | undefined
  size?: Parameters<typeof openCamera>[1]
  /** For somebody who signs with their left hand. */ turned?: boolean
  /** The camera is on from here. What comes back is called when it's off again. */ uses?:
    | (() => () => void)
    | undefined
  /** Opening it takes a moment, and in that moment they can go away again. */ isWanted: () => boolean
}
export type Yourself = { camera: Camera; picture: Picture; close: () => void }

/** Nothing, when it isn't wanted any more by the time it's there. Then the camera is off again, too. */
export async function openYourself({
  camera: wanted,
  size,
  turned,
  uses,
  isWanted,
}: Options): Promise<Yourself | undefined> {
  const isFree = uses?.()
  const camera = await openCamera(wanted, size).catch((error: unknown) => {
    isFree?.()
    throw error
  })
  const off = () => {
    camera.close()
    isFree?.()
  }
  if (!isWanted()) {
    off()
    return undefined
  }
  const picture = await openPicture(camera.track, { turned }).catch((error: unknown) => {
    off()
    throw error
  })
  const close = () => {
    picture.close()
    off()
  }
  if (isWanted()) return { camera, picture, close }
  close()
  return undefined
}
