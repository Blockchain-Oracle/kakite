import { device } from '../engine/device.ts'
import type { Engine } from '../engine/engine.ts'
import type { Asked } from '../engine/may-i.ts'

/** Asks for the camera, right here. The notch has no room for a page, so from there it's asked in Kakite's window. After the yes that one steps aside, and their picture comes down where they pressed their key. */
export function askForYes(engine: Engine, asked?: Asked) {
  const { askInWindow, signThere } = device()
  if (!askInWindow) return asked && engine.mayI.ask(asked)
  asked?.no()
  engine.mayI.ask({ no: () => {}, type: () => {}, yes: () => signThere?.() })
  askInWindow()
}
