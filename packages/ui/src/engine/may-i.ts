// "Can I use your camera?" Nobody signs before their yes, and that's asked in one place: the first visit. Whoever came in without it, because they
// typed or signed in somewhere new, sees that same page once, over the window. Nothing at the notch and nothing in the app ever asks again.
import { newStore } from '@kakite/core/store'

export type Asked = {
  no: () => void
  type: () => void
  /** After the yes, when nothing here waits for it by itself. */ yes?: () => void
}

export function newMayI() {
  /** The question that stands there now. Kakite's window shows it, whoever asked. */
  const asked = newStore<Asked | undefined>(undefined)
  const forget = () => asked.set(undefined)
  return {
    asked,
    ask: (its: Asked) => asked.set(its),
    /** That window is gone, or they've said yes somewhere else. */ forget,
    answered(then?: () => void) {
      forget()
      then?.()
    },
  }
}
