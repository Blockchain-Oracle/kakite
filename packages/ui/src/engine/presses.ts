// Every press and every key, in whichever page of Kakite it happens. A browser only lets somebody speak aloud after one.
import type { Engine } from './engine.ts'

const PRESSED = ['pointerdown', 'keydown'] as const

export function newPresses(engine: Engine) {
  const hearing = new Set<() => void>(),
    tell = () => {
      for (const one of hearing) one()
    }
  /** The window has a page of its own, so it names it. What comes back stops it. */
  function from(page: Document) {
    for (const what of PRESSED) page.addEventListener(what, tell, true)
    return () => {
      for (const what of PRESSED) page.removeEventListener(what, tell, true)
    }
  }
  engine.whileOn(() => from(document))
  return {
    from,
    hear(one: () => void) {
      hearing.add(one)
      return () => void hearing.delete(one)
    },
  }
}
