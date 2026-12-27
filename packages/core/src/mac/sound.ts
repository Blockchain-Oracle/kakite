// Everything this Mac plays, in any app, except our own voice. macOS asks once whether that's all right.
import { type MacSound, shownSound } from '../calls/sound'
import { askMac } from './ask'

export const macSound: MacSound = async () => {
  await askMac('willHear')
  return { track: await shownSound(), close: () => {} }
}
