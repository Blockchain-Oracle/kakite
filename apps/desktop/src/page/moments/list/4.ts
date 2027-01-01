// Home, and what becomes of what you sign there: the same cards and questions as at the notch, on paper.
import type { Moment, Moments } from '../moment.ts'
import {
  AT_ONCE,
  becomes,
  forThree,
  KNOWS_DAD,
  LATE,
  late,
  NOBODY_CALLED_DAD,
  TO_MAYA,
  WHERE_TO_DAD,
  WHICH_DAD,
} from '../outside/for-somebody.ts'

/** They press Sign on Home and sign this. */
const signed = (says: string, then: string, facts: Moment['facts'] = {}, after?: Moment['window']): Moment => ({
  path: '/home',
  facts,
  window: async (it) => {
    await it.press('Sign')
    await it.signs(says)
    await it.sees(then)
    await after?.(it)
  },
})

export default {
  first: { path: '/home', facts: { things: [] } },
  learn: signed(LATE, 'I’ll be late.', becomes([late()])),
  how: signed(LATE, 'I’ll be late.', { ...becomes([late()]), things: KNOWS_DAD }, async ({ signs, sees }) => {
    await signs('How did you know that?')
    await sees('I remembered')
  }),
  two: signed(LATE, 'Which Dad?', WHICH_DAD),
  where: signed(LATE, 'Where do you write to Dad?', WHERE_TO_DAD),
  nobody: signed(LATE, 'Where do you write to Dad?', NOBODY_CALLED_DAD),
  nuts: signed('Remember that I can’t eat nuts.', 'I’ll remember'),
  offline: {
    path: '/home',
    facts: { offline: true },
    window: async ({ type, press, sees }) => {
      await type('What can I cook with eggs and rice?')
      await press('Ask Kakite')
      await sees('Kept')
    },
  },
  note: signed('Note to self: the blue one.', 'The blue one.'),
  lostnot: signed('Yes, that’s fine.', 'Yes, that’s fine.', becomes([TO_MAYA])),
  many: signed(AT_ONCE, 'I’m on my way.', becomes(forThree())),
  sure: signed(LATE, 'I’ll be late.', becomes([late()]), async ({ signs, sees }) => {
    void signs('Send.')
    await sees('Making sure you said send')
  }),
  unsure: signed(LATE, 'I’ll be late.', becomes([late({ stands: 'unsure' })])),
} satisfies Moments
