// “Ask Daniel, Maya and Sam which evening they can come.” One letter to three people, and what comes back.
import type { Card } from '@kakite/core/cards/card'
import type { Moment, Outside } from '../../moment.ts'
import { app, card } from '../../outside/facts.ts'
import { becomes } from '../../outside/for-somebody.ts'
import { TOP } from '../../outside/mac.ts'

const SLACK = app('Slack', 'slack'),
  ASKS = 'Ask Daniel, Maya and Sam which evening they can come.',
  WORDS = 'Dinner at mine? Which evening can you come?',
  GROUP = '00000000-0000-4000-9000-000000000010'
const each = (more: Partial<Card> = {}) =>
  ['Daniel', 'Maya', 'Sam'].map((name) =>
    card(WORDS, { to: [{ name }], app: 'Slack', logo: 'slack', group: GROUP, ...more }),
  )
const signed = (then?: (it: Outside) => Promise<void>, cards = each()): Moment => ({
  facts: { ...becomes(cards), apps: [SLACK] },
  async notch(it) {
    if (document.documentElement.dataset.over === undefined) await it.press('Sign')
    else it.tell('start', { cursor: 'nowhere', app: 'Slack', target: 'Slack', top: TOP })
    await it.signs(ASKS)
    await it.sees('Send 3')
    await then?.(it)
  },
})

export const PEOPLE = {
  peoplecard: signed(),
  peoplegoes: signed((it) => it.press('Send 3')),
  peoplesent: signed(async (it) => {
    await it.press('Send 3')
    await it.passes(5_200)
    await it.sees(document.documentElement.dataset.over === undefined ? 'Sign or type anything' : 'Sent')
  }),
  peopletypes: signed((it) => it.press('Change it')),
  // Typed and sent with one press: all three have the new words, and it stays one letter.
  peopletyped: signed(async (it) => {
    await it.press('Change it')
    await it.type(' I’ll cook.')
    await it.press('Send 3')
    await it.sees('Sending')
  }),
  peoplebin: signed((it) => it.press('Throw it away')),
  // One of them they've never written to from here.
  peoplenew: signed(
    undefined,
    each().map((one, i) =>
      i === 1
        ? { ...one, to: [{ name: 'Maya Lindqvist', called: 'Maya', address: 'maya@example.com', first: 'new' }] }
        : one,
    ),
  ),
} satisfies Record<string, Moment>
