// Something for somebody: what it says, who gets it, and your yes.
import type { Card } from '@kakite/core/cards/card'
import type { Moment, Moments } from '../moment.ts'
import { app, card } from '../outside/facts.ts'
import { TOP } from '../outside/mac.ts'

/** The one they have connected, so its logo may stand on the card. */
const GMAIL = app('Gmail', 'gmail')
const DAD = [{ name: 'Dad', address: 'dad@example.com' }]
/** They sign it over somebody's app, and these cards come of it. */
const asked = (says: string, cards: Card[], more: Moment = {}): Moment => ({
  ...more,
  facts: {
    apps: [GMAIL],
    cards,
    does: {
      stands: 'waits',
      steps: cards.map(({ id, words }) => ({
        id: `s-${id}`,
        says: words,
        stands: 'waits',
        card: id,
        app: 'Gmail',
        logo: 'gmail',
        at: GMAIL.id,
      })),
    },
    ...more.facts,
  },
  notch: async ({ tell, signs, press, sees }) => {
    if (document.documentElement.dataset.over === undefined) await press('Sign')
    else tell('start', { cursor: 'box', app: 'Slack', target: 'a box', top: TOP })
    await signs(says)
    await sees(cards[0]!.words)
  },
})
const late = (more: Partial<Card> = {}) => card('I’ll be late.', { to: DAD, ...more })
const LATE = 'Tell my dad I will be late.'

export default {
  conn: asked(LATE, [late()]),
  sure: asked(LATE, [late()]),
  unsure: asked(LATE, [late({ stands: 'unsure' })]),
  lostnot: asked('Yes, that’s fine.', [
    card('Yes, that’s fine.', {
      to: [{ name: 'Maya', address: 'maya@example.com' }],
      about: 'Lunch on Friday',
      asked: 'Does one o’clock work? The place by the river.',
    }),
  ]),
} satisfies Moments
