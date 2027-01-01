// Something for somebody: what it says, who gets it, and your yes.
import type { Card } from '@kakite/core/cards/card'
import type { Place, Thing } from '@kakite/core/kept/thing'
import type { Moment, Moments, Outside } from '../moment.ts'
import { app, card, thing } from '../outside/facts.ts'
import { TOP } from '../outside/mac.ts'

/** The one they have connected, so its logo may stand on the card. */
const GMAIL = app('Gmail', 'gmail')
const DAD = [{ name: 'Dad', address: 'dad@example.com' }]
const signed =
  (says: string, then: string) =>
  async ({ tell, signs, press, sees }: Outside) => {
    if (document.documentElement.dataset.over === undefined) await press('Sign')
    else tell('start', { cursor: 'box', app: 'Slack', target: 'a box', top: TOP })
    await signs(says)
    await sees(then)
  }
/** They sign it over somebody's app, and these cards come of it. */
const asked = (says: string, cards: Card[], { after, ...more }: Moment & { after?: Moment['notch'] } = {}): Moment => ({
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
  notch: async (it) => {
    await signed(says, cards[0]!.words)(it)
    await after?.(it)
  },
})
/** Two or three things to pick from, and nothing is written before they picked. */
const which = (says: string, question: string, choices: string[], things: Thing[] = []): Moment => ({
  facts: { apps: [GMAIL], things, does: { stands: 'asking', question: { says: question, choices } } },
  notch: signed(says, question),
})
const wrote = (where: string, key: string, last: string): Place => ({ app: where, key, times: 2, last })
const person = (words: string, ...at: Place[]) =>
  thing('person', words, { from: { at: '2026-05-02T10:00:00Z', by: 'sent' }, at })
const AT_ONCE = 'Tell Maya, Daniel and Tola that I’m on my way.'
/** Three people with one sentence, each on a card of their own, and one yes for all of them. */
const forThree = (group = '00000000-0000-4000-9000-000000000003') =>
  ['Maya', 'Daniel', 'Tola'].map((name) =>
    card('I’m on my way.', { group, to: [{ name, address: `${name.toLowerCase()}@example.com` }] }),
  )
const late = (more: Partial<Card> = {}) => card('I’ll be late.', { to: DAD, ...more })
const LATE = 'Tell my dad I will be late.'

export default {
  two: which(
    LATE,
    'Which Dad?',
    ['Dad', 'Dad, work'],
    [
      person('Dad', wrote('WhatsApp', 'whatsapp', '2026-12-30T17:12:00+01:00')),
      person('Dad, work', wrote('Gmail', 'gmail', '2026-05-02T10:00:00Z')),
    ],
  ),
  where: which(
    LATE,
    'Where do you write to Dad?',
    ['WhatsApp', 'Gmail'],
    [
      person(
        'Dad',
        wrote('WhatsApp', 'whatsapp', '2026-12-30T17:12:00+01:00'),
        wrote('Gmail', 'gmail', '2026-12-28T10:00:00Z'),
      ),
    ],
  ),
  nobody: which(LATE, 'Where do you write to Dad?', ['Gmail', 'Outlook', 'Slack']),
  many: asked(AT_ONCE, forThree()),
  pile: {
    facts: {
      apps: [GMAIL],
      cards: [
        card('Yes, I’ll bring the drawings.', { to: [{ name: 'Maya', address: 'maya@example.com' }] }),
        card('Seven is good.', { to: [{ name: 'Tola', address: 'tola@example.com' }] }),
        card('Thank you for the photos.', { to: [{ name: 'Sam', address: 'sam@example.com' }] }),
      ],
    },
    notch: async ({ tell, press, sees }) => {
      if (document.documentElement.dataset.over === undefined) await press('Sign')
      else tell('start', { cursor: 'box', app: 'Slack', target: 'a box', top: TOP })
      await sees('You')
      await press('Shrink camera')
    },
  },
  conn: asked(LATE, [late()]),
  nuts: { notch: signed('Remember that I can’t eat nuts.', 'You can’t eat nuts.') },
  how: asked(LATE, [late()], {
    facts: {
      things: [
        thing('person', 'Dad', {
          name: 'Peter Weber',
          from: { at: '2026-12-28T10:00:00Z', by: 'sent' },
          at: [{ ...wrote('Gmail', 'gmail', '2026-12-28T10:00:00Z'), address: 'dad@example.com' }],
        }),
      ],
    },
    after: async ({ signs, sees }) => {
      await signs('How did you know that?')
      await sees('I remembered')
    },
  }),
  sure: asked(LATE, [late()], {
    after: async ({ signs, sees }) => {
      void signs('Send.')
      await sees('Making sure you said send')
    },
  }),
  unsure: asked(LATE, [late({ stands: 'unsure' })]),
  lostnot: asked('Yes, that’s fine.', [
    card('Yes, that’s fine.', {
      to: [{ name: 'Maya', address: 'maya@example.com' }],
      about: 'Lunch on Friday',
      asked: 'Does one o’clock work? The place by the river.',
    }),
  ]),
} satisfies Moments
