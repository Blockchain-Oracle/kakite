// You, in front of the camera: the camera itself, and the picture of you that's looked at and sent. They come and go together.
import { openCamera, type Camera } from './camera.ts'
import { openPicture, type Picture } from './picture.ts'

type Options = {
  camera: string | undefined
  size?: Parameters<typeof openCamera>[1]
  /** For somebody who signs with their left hand. */ turned?: boolean
  /** Opening it takes a moment, and in that moment they can go away again. */ isWanted: () => boolean
}
export type Yourself = { camera: Camera; picture: Picture; close: () => void }

/** Nothing, when it isn't wanted any more by the time it's there. Then the camera is off again, too. */
export async function openYourself({ camera: wanted, size, turned, isWanted }: Options): Promise<Yourself | undefined> {
  const camera = await openCamera(wanted, size)
  if (!isWanted()) {
    camera.close()
    return undefined
  }
  const picture = await openPicture(camera.track, { turned }).catch((error: unknown) => {
    camera.close()
    throw error
  })
  const close = () => {
    picture.close()
    camera.close()
  }
  if (isWanted()) return { camera, picture, close }
  close()
  return undefined
}
