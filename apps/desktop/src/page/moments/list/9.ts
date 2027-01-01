// You select something, sign, and it's about that: what it means, other words for yours, or what's drawn there.
import type { Written } from '@kakite/core/asking/writing'
import type { Selected, Where } from '../../../contract.ts'
import type { Moment, Moments } from '../moment.ts'
import type { Facts } from '../outside/facts.ts'
import { TOP } from '../outside/mac.ts'

const LETTER =
    'The monthly licence fee for the above premises shall be revised upward by $14.50 with effect from 1 April.',
  MEANS = 'Your garage costs $14.50 more a month from 1 April.'
const YOURS =
    'Hi Daniel, I just wanted to let you know that I’m really sorry, but it looks like I might need one more day for the new design.',
  SHORTER = 'Hi Daniel, I need one more day for the new design.',
  KINDER = 'Hi Daniel, thank you for waiting. I need one more day for the new design, and then it’s yours.'

/** They select these words, press their key, and sign. `then`: what there is to see when it's done. */
const about = (
  selected: Partial<Selected> & { words: string },
  says: string,
  then: string,
  writes: Partial<Written>,
  { app = 'Slack', after, ...facts }: Partial<Facts> & { app?: string; after?: Moment['notch'] } = {},
): Moment => {
  const where: Where = {
    cursor: selected.canChange ? 'box' : 'nowhere',
    app,
    target: 'a box',
    selected: { canChange: false, isCut: false, ...selected },
  }
  return {
    facts: { writes, ...facts, mac: { here: () => where, ...facts.mac } },
    notch: async (it) => {
      it.tell('start', { ...where, top: TOP })
      await it.signs(says)
      await it.sees(then)
      await after?.(it)
    },
  }
}
const MINE = { words: YOURS, canChange: true }
const shorter = (writes: Partial<Written>, then: string, more?: Parameters<typeof about>[4]) =>
  about(MINE, 'Make it shorter.', then, { is: 'change', name: 'Shorter', words: SHORTER, ...writes }, more)
const GMAIL = { app: 'Gmail' }

export default {
  next: about({ words: LETTER }, 'What does this mean?', '$14.50 more', { is: 'answer', words: MEANS }, GMAIL),
  flip: about(MINE, 'Is this too long?', 'Change the words instead', {
    is: 'answer',
    words: 'A little. He only needs to know: one more day.',
  }),
  only: about(
    { words: LETTER },
    'Make it shorter.',
    'only be read',
    { is: 'change', name: 'Shorter', words: MEANS },
    GMAIL,
  ),
  typed: shorter({}, 'You were typing', { mac: { put: () => 'elsewhere' } }),
  left: shorter({ left: ['I’m really sorry'] }, 'Without'),
  friday: shorter({ words: 'Hi Daniel, you get the new design on Friday.', look: ['Friday'] }, 'right?'),
  link: about({ ...MINE, link: 'new design' }, 'Make it shorter.', 'would go', {
    is: 'change',
    name: 'Shorter',
    words: SHORTER,
  }),
  short: shorter({ words: YOURS }, 'as short as it gets'),
  failed: shorter({}, 'didn’t work', { server: { 'POST /api/writing': { code: 'busy' } } }),
  // Nothing in the prototype has this name: it's the first thing its page does by itself.
  versions: shorter({}, 'What changed', {
    after: async ({ comes, signs, press, sees }) => {
      comes({ writes: { is: 'change', name: 'Kinder', words: KINDER } })
      await signs('Kinder.')
      await sees('Kinder')
      await press('What changed')
      await sees('thank you for waiting')
    },
  }),
} satisfies Moments
