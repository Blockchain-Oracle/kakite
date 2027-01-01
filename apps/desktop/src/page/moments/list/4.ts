// Home, and what becomes of what you sign there: the same cards and questions as at the notch, on paper.
import type { Card } from '@kakite/core/cards/card'
import type { Moment, Moments } from '../moment.ts'
import {
  AT_ONCE,
  becomes,
  forThree,
  FROM_YESTERDAY,
  IN_DRAFTS,
  KNOWS_DAD,
  LATE,
  late,
  NOBODY_FROM_A_PAGE,
  NOT_CONNECTED,
  NOT_THERE,
  ONLY_BY_HAND,
  REFUSED,
  SENT_THERE,
  TO_LAUNCH,
  TO_MAYA,
  waitSince,
  WAITS_AT_THE_MAC,
  WHERE_FROM_A_PAGE,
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

/** Something lies there since before, and they opened it. */
const waits = (card: ReturnType<typeof late>, then: string): Moment => ({
  path: `/home/${card.id}`,
  facts: waitSince(card),
  window: async ({ sees }) => {
    await sees(then)
  },
})

/** They were in Gmail meanwhile, and come back to the card. */
const backFromGmail = (inDrafts: Partial<Card>, then: string): Moment => ({
  path: `/home/${IN_DRAFTS.id}`,
  facts: { ...waitSince(IN_DRAFTS), inDrafts },
  window: async ({ sees }) => {
    await sees(IN_DRAFTS.words)
    window.dispatchEvent(new Event('focus'))
    await sees(then)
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
  where: signed(LATE, 'Where do you write to Dad?', WHERE_FROM_A_PAGE),
  nobody: signed(LATE, 'Where do you write to Dad?', NOBODY_FROM_A_PAGE),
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
  named: signed('Tell my dad on WhatsApp I will be late.', 'I’ll be late.', ONLY_BY_HAND),
  drafted: backFromGmail(SENT_THERE, 'You sent it from Gmail'),
  noldraft: backFromGmail(NOT_THERE, 'Did you send it from there?'),
  onlymac: waits(WAITS_AT_THE_MAC, 'waiting on your Mac'),
  late: waits(FROM_YESTERDAY, 'yesterday'),
  con: signed(LATE, 'Connect', NOT_CONNECTED),
  nod: signed(LATE, 'I’ll be late.', becomes([late()]), async ({ signs, sees }) => {
    await signs('Yes, that’s fine.')
    await sees('and it goes')
  }),
  other: signed(LATE, 'I’ll be late.', becomes([late()]), async ({ hands, sees }) => {
    hands('two people')
    await sees('Only you can send it.')
  }),
  away: signed(LATE, 'I’ll be late.', becomes([late()]), async ({ press, sees }) => {
    await press('Throw it away')
    await sees('Thrown away')
  }),
  no: signed(
    'Tell launch I need one more day.',
    TO_LAUNCH.words,
    { ...becomes([TO_LAUNCH]), goes: REFUSED },
    async ({ press, passes, sees }) => {
      await press('Send')
      await sees('Undo')
      passes(6_000)
      await sees('Only Daniel')
    },
  ),
  lostnot: signed('Yes, that’s fine.', 'Yes, that’s fine.', becomes([TO_MAYA])),
  many: signed(AT_ONCE, 'I need one more day.', becomes(forThree())),
  sure: signed(LATE, 'I’ll be late.', becomes([late()]), async ({ signs, sees }) => {
    void signs('Send.')
    await sees('Making sure you said send')
  }),
  unsure: signed(LATE, 'I’ll be late.', becomes([late({ stands: 'unsure' })])),
} satisfies Moments
