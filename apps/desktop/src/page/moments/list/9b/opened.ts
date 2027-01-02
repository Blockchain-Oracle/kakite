// What somebody has just opened has a date in it, or is long. On a Mac our own rules find that, and here it's told.
import type { Offered } from '@kakite/core/now/offered'
import type { Moment, Outside } from '../../moment.ts'
import { CALENDAR, OUTSIDE } from '../../outside/days.ts'
import type { Facts } from '../../outside/facts.ts'
import { TOP } from '../../outside/mac.ts'

const KEYS = ['⌥', 'Space']
type Then = (it: Outside) => Promise<void> | void
const opens = (
  offered: Offered,
  behind: NonNullable<Moment['behind']>,
  facts: Partial<Facts>,
  sees: string,
  then?: Then,
): Moment => ({
  behind,
  facts: { apps: [CALENDAR], ...facts },
  async notch(it) {
    it.tell('offer', { id: 1, could: [offered], keys: KEYS })
    await it.sees(sees)
    await then?.(it)
  },
})

const SAID = 'Saturday at 7',
  START = new Date('2027-01-02T19:00').toISOString(),
  PUT = {
    id: 'puts',
    says: 'Dinner with Daniel',
    stands: 'done',
    app: 'Google Calendar',
    logo: 'googlecalendar',
    when: START,
    canUndo: true,
  } as const,
  here = { ...OUTSIDE, facts: () => ({ awake: true, shared: false, sounds: [], there: true }) },
  date = (then?: Then, facts: Partial<Facts> = {}) =>
    opens(
      {
        kind: 'date',
        said: SAID,
        isQuote: true,
        title: PUT.says,
        start: START,
        end: new Date('2027-01-02T22:00').toISOString(),
      },
      {
        name: 'Gmail',
        says: [`Dinner at mine on ${SAID}! My brother is cooking, so come hungry. Who’s in?`],
        about: SAID,
      },
      { does: { steps: [PUT], stands: 'done' }, mac: here, ...facts },
      'Put it in your calendar?',
      then,
    )
/** Their key says neither yes nor no: it only opens the camera. */
const camera: Then = (it) =>
  it.tell('start', { cursor: 'nowhere', app: 'Gmail', target: 'the window', top: TOP, isAsked: true })

const RENT = [
  'Hello,',
  'Once a year we look at what every garage costs us. The new rent is $14.50 more. From 1 April you pay $76.50 a month, and until then it stays $62.00.',
  'In January we paint the gates. On 14 and 15 January nobody can drive in or out, so please park somewhere else on those two days. The side door stays open the whole time. From February there’s light in the yard all night, and every garage gets a second key.',
  'You have to answer before Friday. Call Maya if you have a question.',
  'Harbor Garages',
]
const TITLE = 'The rent for your garage',
  letter = (then?: Then) =>
    opens(
      { kind: 'letter', title: TITLE, words: RENT.join('\n'), app: 'gmail', where: 'Gmail' },
      { name: 'Gmail', says: [TITLE, ...RENT], about: TITLE },
      {
        mac: here,
        server: {
          'POST /api/signing/short': () => ({
            words: 'From 1 April your garage costs $76.50 a month. On 14 and 15 January you can’t drive in or out.',
          }),
        },
      },
      'Shall I sign it to you?',
      then,
    )

export const OPENED = {
  date: date(),
  'date-key': date(camera),
  'date-yes': date(async (it) => {
    await it.press('Yes')
    await it.sees(PUT.says)
  }),
  'date-undid': date(async (it) => {
    await it.press('Yes')
    await it.press('Undo')
    await it.sees('Undone')
  }),
  'date-signed': date(async (it) => {
    await camera(it)
    await it.signs('Yes.')
    await it.sees(PUT.says)
  }),
  'date-notnow': date((it) => it.press('Not now')),
  'date-off': date(async (it) => {
    await it.press('Not now')
    await it.press('Never for dates')
  }),
  // They haven't connected a calendar, so there's nowhere to put it.
  'date-nocal': {
    ...date(undefined, { apps: [] }),
    notch: (it: Outside) => it.tell('offer', { id: 1, could: [], keys: KEYS }),
  },
  letter: letter(),
  'letter-signed': letter((it) => it.press('Yes')),
  'letter-notnow': letter((it) => it.press('Not now')),
} satisfies Record<string, Moment>
