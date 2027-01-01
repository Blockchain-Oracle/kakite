// The same few people and sentences at the notch and on Home: Dad, who it isn't sure about, and three people at once.
import type { Card } from '@kakite/core/cards/card'
import type { Place, Thing } from '@kakite/core/kept/thing'
import type { Job, Step } from '@kakite/core/kept/job'
import { app, card, job, thing, type Facts } from './facts.ts'
import { inABox } from './in-a-box.ts'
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

const waitsFor = (cards: Card[]): Partial<Job> => ({
  stands: 'waits',
  steps: cards.map(({ id, words, app: where = 'Gmail' }) => ({
    id: `s-${id}`,
    says: words,
    stands: 'waits',
    card: id,
    app: where,
    logo: where.toLowerCase(),
    at: (where === 'Slack' ? SLACK : GMAIL).id,
  })),
})
/** What they sign becomes these cards, and each waits for their yes. */
export const becomes = (cards: Card[]): Partial<Facts> => ({
  apps: cards.some((one) => one.app === 'Slack') ? [GMAIL, SLACK] : [GMAIL],
  cards,
  does: waitsFor(cards),
})
/** They wait since before. A card shows Gmail's logo only when what it came from went through a Gmail that's still connected. */
export const waitSince = (...cards: Card[]): Partial<Facts> => {
  const both = cards.map((one) => {
    const from = job(LATE, waitsFor([one]))
    return { from, one: { ...one, group: from.id } }
  })
  return { apps: [GMAIL], cards: both.map(({ one }) => one), jobs: both.map(({ from }) => from) }
}
/** Two or three things to pick from, and nothing is written before they picked. */
const asks = (question: string, choices: string[], things: Thing[] = []): Partial<Facts> => ({
  apps: [GMAIL],
  things,
  does: {
    stands: 'asking',
    question: { says: question, choices, for: { to: 'Dad', words: 'I’ll be late.' } },
  },
})
/** It looked for him there, and found nobody. */
const lookedIn = (...places: [string, string][]): Step[] =>
  places.map(([where, logo]) => ({
    id: `s-${logo}`,
    says: 'Look for Dad',
    stands: 'done',
    looks: true,
    app: where,
    logo,
  }))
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
/** In a browser only what works from there is asked about, so WhatsApp isn't. */
export const WHERE_FROM_A_PAGE: Partial<Facts> = {
  ...asks(
    'Where do you write to Dad?',
    ['Gmail', 'Slack'],
    [
      person(
        'Dad',
        wrote('Gmail', 'gmail', '2026-12-28T10:00:00Z'),
        wrote('Slack', 'slack', '2026-12-12T10:00:00Z'),
        wrote('WhatsApp', 'whatsapp', '2026-12-30T17:12:00+01:00'),
      ),
    ],
  ),
  apps: [GMAIL, SLACK],
}
const nobody = (choices: string[], ...looked: [string, string][]): Partial<Facts> => {
  const its = asks('Where do you write to Dad?', choices)
  return { ...its, does: { ...its.does, steps: lookedIn(...looked) } }
}
export const NOBODY_CALLED_DAD = nobody(['WhatsApp', 'Messages', 'Gmail'], ['Gmail', 'gmail'], ['WhatsApp', 'whatsapp'])
export const NOBODY_FROM_A_PAGE: Partial<Facts> = {
  ...nobody(['Gmail', 'Slack', 'Outlook'], ['Gmail', 'gmail'], ['Slack', 'slack']),
  apps: [GMAIL, SLACK],
}
/** It wrote to him before, and that's how it knows who "my dad" is. */
export const KNOWS_DAD: Thing[] = [
  thing('person', 'Dad', {
    name: 'Peter Weber',
    from: { at: '2026-12-28T10:00:00Z', by: 'sent' },
    at: [{ ...wrote('Gmail', 'gmail', '2026-12-28T10:00:00Z'), address: 'dad@example.com' }],
  }),
]
/** Gmail isn't connected, so his words lie there and wait for that. */
export const NOT_CONNECTED: Partial<Facts> = {
  apps: [],
  does: {
    stands: 'asking',
    needs: { app: 'gmail', name: 'Gmail', for: { to: 'Dad', words: 'I’ll be late.' } },
  },
}
/** They're signed in to it in the browser. So his words lie in a new email there, and only wait for "send". */
const IN_GMAIL = late({
  to: [{ name: 'dad@example.com', called: 'Dad' }],
  about: 'Late today',
  app: 'Gmail',
  logo: 'gmail',
  here: { device: THIS_MAC, holds: 'held', isSeen: true },
})
export const LIES_IN_GMAIL: Partial<Facts> = {
  apps: [],
  cards: [IN_GMAIL],
  does: {
    stands: 'waits',
    steps: [{ id: 's-there', says: 'Write it in Gmail', stands: 'waits', card: IN_GMAIL.id }],
  },
  mac: { presses: inABox({ app: 'Gmail', to: 'Dad', words: IN_GMAIL.words }) },
}
export const ONLY_BY_HAND: Partial<Facts> = {
  does: {
    stands: 'asking',
    needs: {
      app: 'whatsapp',
      name: 'WhatsApp',
      byHand: true,
      for: { to: 'Dad', words: 'I’ll be late.' },
    },
  },
}
/** Signed at the Mac, and looked at in a browser. */
export const WAITS_AT_THE_MAC = late({
  app: 'WhatsApp',
  logo: 'whatsapp',
  to: [{ name: 'Dad' }],
  here: { device: 'their-mac', holds: 'I’ll be late.' },
})
const YESTERDAY = '2026-12-29T19:10:00'
export const FROM_YESTERDAY = late({ madeAt: YESTERDAY, changedAt: YESTERDAY, stoodAt: YESTERDAY })
export const TO_LAUNCH = card('I need one more day.', { to: [{ name: '#launch' }], app: 'Slack', logo: 'slack' })
export const REFUSED: Partial<Card> = { stands: 'not-sent', why: 'Only Daniel can write there.', refused: true }
/** Two things in one sentence: the answer waits, and the dinner is in the calendar already. */
export const TO_DANIEL = card('I’ll come.', {
  to: [{ name: 'Daniel', address: 'daniel@example.com' }],
  about: 'Saturday at 7',
  asked: 'My brother is cooking.',
})
export const BOTH: Partial<Facts> = {
  apps: [GMAIL],
  cards: [TO_DANIEL],
  does: {
    stands: 'waits',
    steps: [
      {
        id: 's-dinner',
        says: 'Dinner, Saturday 19:00',
        stands: 'done',
        app: 'Google Calendar',
        logo: 'googlecalendar',
        canUndo: true,
      },
      { id: 's-daniel', says: TO_DANIEL.words, stands: 'waits', card: TO_DANIEL.id, app: 'Gmail', at: GMAIL.id },
    ],
  },
}
export const AT_ONCE = 'Tell Maya, Tola and Sam I need one more day.'
/** Three people with one sentence, each on a card of their own, and one yes for all of them. */
export const forThree = (group = '00000000-0000-4000-9000-000000000003') =>
  [
    { to: [{ name: 'Maya' }], app: 'Slack', logo: 'slack' },
    { to: [{ name: 'Tola', address: 'tola@example.com' }] },
    { to: [{ name: 'Sam', address: 'sam@example.com' }] },
  ].map((more) => card('I need one more day.', { group, ...more }))
export const TO_MAYA = card('Yes, that’s fine.', {
  to: [{ name: 'Maya', address: 'maya@example.com' }],
  about: 'Lunch on Friday',
  asked: 'Does one o’clock work? The place by the river.',
})
/** The day in it is a sign that looks like another one. */
export const ON_FRIDAY = card('Can we meet on Friday?', {
  to: [{ name: 'Maya', address: 'maya@example.com' }],
  about: 'The new pictures',
  asked: 'They’re done. When do you have time?',
})
export const OR_MONDAY = ['Can we meet on Friday?', 'Can we meet on Monday?'] as const
/** It lies in their Gmail drafts too, and they've been there. */
export const IN_DRAFTS = late({ draft: {} })
export const SENT_THERE: Partial<Card> = { stands: 'sent', sentThere: '2026-12-30T17:49:00', draft: undefined }
export const NOT_THERE: Partial<Card> = {
  stands: 'not-sent',
  why: 'It isn’t in your Gmail drafts any more. Did you send it from there?',
  draft: { isGone: true },
}
export const THREE_WAIT: Card[] = [
  card('Yes, I’ll bring the drawings.', { to: [{ name: 'Maya', address: 'maya@example.com' }] }),
  card('Seven is good.', { to: [{ name: 'Tola', address: 'tola@example.com' }] }),
  card('Thank you for the photos.', { to: [{ name: 'Sam', address: 'sam@example.com' }] }),
]
