import { device } from '../engine/device.ts'
import type { Engine } from '../engine/engine.ts'

/** With a camera that may be used it's done at once. Without, the yes is asked first, and there typing is one press away. The shape over the screen has no room for that question, so Kakite's window opens for it. */
export function toSign(engine: Engine, then: () => void) {
  if (engine.camera.now().yes) return then()
  engine.mayI.ask({ no: () => {}, type: () => engine.stage.types(true), yes: then })
  device().askInWindow?.()
}
