// Step 6 of the prototype: Apps.
import type { Moments } from '../moment.ts'
import { LATE, NOBODY_FROM_A_PAGE } from '../outside/for-somebody.ts'

const pressTheirKey = () =>
  dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ', altKey: true, bubbles: true }))

export default {
  asked: {
    path: '/apps',
    facts: { ...NOBODY_FROM_A_PAGE, apps: [] },
    window: async ({ signs, sees }) => {
      pressTheirKey()
      await signs(LATE)
      await sees('Nothing’s connected yet')
    },
  },
} satisfies Moments
