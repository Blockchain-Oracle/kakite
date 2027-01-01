// The same few people and sentences at the notch and on Home: Dad, who it isn't sure about, and three people at once.
import type { Card } from '@kakite/core/cards/card'
import type { Place, Thing } from '@kakite/core/kept/thing'
import { app, card, thing, type Facts } from './facts.ts'
import { THIS_MAC } from './mac.ts'

/** The ones they have connected, so their logos may stand on a card. */
export const GMAIL = app('Gmail', 'gmail'),
  SLACK = app('Slack', 'slack')
export const LATE = 'Tell my dad I will be late.'
const DAD = [{ name: 'Dad', address: 'dad@example.com' }]
export const late = (more: Partial<Card> = {}) => card('I’ll be late.', { to: DAD, ...more })

/** Nothing went to him from here yet, so who that is stands there too. */
export const LATE_FIRST = late({
  to: [{ name: 'Peter Weber', address: 'dad@example.com', called: 'Dad', first: 'wrote' }],
})
/** It can't be brought back, so it's named on the button. */
export const LAST_MESSAGE = card('Yes, rice and eggs', {
  to: [{ name: 'Mom' }],
  app: 'WhatsApp',
  logo: 'whatsapp',
  about: 'Delete it for everyone',
  does: 'Delete',
  forGood: true,
  fixed: true,
  here: { device: THIS_MAC, holds: 'the message' },
})

/** What they sign becomes these cards, and each waits for their yes. */
export const becomes = (cards: Card[]): Partial<Facts> => ({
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
})
/** Two or three things to pick from, and nothing is written before they picked. */
const asks = (question: string, choices: string[], things: Thing[] = []): Partial<Facts> => ({
  apps: [GMAIL],
  things,
  does: { stands: 'asking', question: { says: question, choices } },
})
const wrote = (where: string, key: string, last: string): Place => ({ app: where, key, times: 2, last })
const person = (words: string, ...at: Place[]) =>
  thing('person', words, { from: { at: '2026-05-02T10:00:00Z', by: 'sent' }, at })

export const WHICH_DAD = asks(
  'Which Dad?',
  ['Dad', 'Dad, work'],
  [
    person('Dad', wrote('WhatsApp', 'whatsapp', '2026-12-30T17:12:00+01:00')),
    person('Dad, work', wrote('Gmail', 'gmail', '2026-05-02T10:00:00Z')),
  ],
)
export const WHERE_TO_DAD = asks(
  'Where do you write to Dad?',
  ['WhatsApp', 'Gmail'],
  [
    person(
      'Dad',
      wrote('WhatsApp', 'whatsapp', '2026-12-30T17:12:00+01:00'),
      wrote('Gmail', 'gmail', '2026-12-28T10:00:00Z'),
    ),
  ],
)
export const NOBODY_CALLED_DAD = asks('Where do you write to Dad?', ['Gmail', 'Outlook', 'Slack'])
/** It wrote to him before, and that's how it knows who "my dad" is. */
export const KNOWS_DAD: Thing[] = [
  thing('person', 'Dad', {
    name: 'Peter Weber',
    from: { at: '2026-12-28T10:00:00Z', by: 'sent' },
    at: [{ ...wrote('Gmail', 'gmail', '2026-12-28T10:00:00Z'), address: 'dad@example.com' }],
  }),
]
export const AT_ONCE = 'Tell Maya, Daniel and Tola that I’m on my way.'
/** Three people with one sentence, each on a card of their own, and one yes for all of them. */
export const forThree = (group = '00000000-0000-4000-9000-000000000003') =>
  ['Maya', 'Daniel', 'Tola'].map((name) =>
    card('I’m on my way.', { group, to: [{ name, address: `${name.toLowerCase()}@example.com` }] }),
  )
export const TO_MAYA = card('Yes, that’s fine.', {
  to: [{ name: 'Maya', address: 'maya@example.com' }],
  about: 'Lunch on Friday',
  asked: 'Does one o’clock work? The place by the river.',
})
export const THREE_WAIT: Card[] = [
  card('Yes, I’ll bring the drawings.', { to: [{ name: 'Maya', address: 'maya@example.com' }] }),
  card('Seven is good.', { to: [{ name: 'Tola', address: 'tola@example.com' }] }),
  card('Thank you for the photos.', { to: [{ name: 'Sam', address: 'sam@example.com' }] }),
]
