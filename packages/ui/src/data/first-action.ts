import { saidTimer } from '@kakite/core/timers'
import type { Engine } from '../engine/engine.ts'
import { setLook } from '../look/look.ts'
import type { Look } from '../look/before.ts'

type Result = { says: string; undo?: () => void }
const size =
  /^(?:make (?:the |your |my )?(?:letters|text|font|words) (?:bigger|larger|smaller)|(?:increase|decrease) (?:the )?(?:text|font|letter) size)$/i
const theme =
  /^(?:(?:set|make|change|switch|turn on) )?(?:(?:the )?(?:theme|kakite|app|it) )?(?:to )?(dark|light|system)(?: mode| theme)?$/i
const time = /^(?:what(?:’s|'s| is) the time|what time is it)(?: now)?$/i
const date = /^(?:what day is it|what(?:’s|'s| is) (?:the|today['’]s) date)(?: today)?$/i

// Only reversible, device-local actions during practice. Anything outside
// this set goes to a draft, never straight to a connected app.
export function firstAction(engine: Engine, spoken: string, look: Look): Result | undefined {
  const words = spoken
    .trim()
    .replace(/^(?:(?:please|can you|could you)\s+)+/i, '')
    .replace(/[.!?]+$/, '')
    .trim()
  const timer = saidTimer(words)
  if (timer) return { says: 'Your timer is running.', undo: engine.practiceTimers.start(timer.ms, timer.name) }
  if (size.test(words)) {
    const letters = /smaller|decrease/i.test(words) ? 'normal' : 'bigger'
    const says =
      letters === 'bigger' ? 'Every letter in Kakite is bigger now.' : 'The letters are back to their usual size.'
    if (look.letters === letters) return { says }
    setLook({ letters })
    return { says, undo: () => setLook({ letters: look.letters }) }
  }
  const to = theme.exec(words)?.[1]?.toLowerCase()
  if (to) {
    const choice = to === 'light' || to === 'dark' ? to : 'device'
    const says =
      choice === 'device'
        ? 'I’ll follow this device.'
        : choice === 'dark'
          ? 'Kakite is dark now.'
          : 'Kakite is light now.'
    if (look.theme === choice) return { says }
    setLook({ theme: choice })
    return { says, undo: () => setLook({ theme: look.theme }) }
  }
  if (time.test(words)) return { says: new Intl.DateTimeFormat(undefined, { timeStyle: 'short' }).format(new Date()) }
  if (date.test(words)) return { says: new Intl.DateTimeFormat(undefined, { dateStyle: 'full' }).format(new Date()) }
}
