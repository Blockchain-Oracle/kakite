// Step 10 of the prototype: what Kakite does. First what has a time: a timer, an alarm, a reminder.
import { appAt } from '@kakite/core/apps/pages'
import type { Thing } from '@kakite/core/kept/thing'
import type { Moment, Moments, Outside } from '../moment.ts'
import type { Job } from '@kakite/core/kept/job'
import { app, job, NOW, thing, type Facts } from '../outside/facts.ts'
import { AT_TEN, BLUE, CAKE, made, makes, NO_HOUR, THREE } from '../outside/made.ts'
import { TOP } from '../outside/mac.ts'
import {
  AT_EIGHT,
  CARD,
  DINNER,
  DINNER_IS_IN,
  done,
  drawing,
  FLIGHT,
  FOUND,
  going,
  HOUSE,
  IN_DRIVE,
  IN_IT,
  IS_SET,
  LOOKS,
  NOT_IN_IT,
  ORDERED,
  orders,
  WRITES,
} from '../outside/orders.ts'
import { LOOKOUT } from './10/lookout.ts'
import { REMIND } from './10/remind.ts'
import { EVENING } from './10/evening.ts'
import { FIND } from './10/find.ts'
import { PEOPLE } from './10/people.ts'
import { SIGNED_FORM } from './9b/form.ts'

const MINUTE = 60_000,
  SOON = 1_500
const from = (at: Date, ms: number) => new Date(at.getTime() + ms).toISOString(),
  timer = (at: Date, inMs: number, minutes: number, name = 'Pasta') =>
    thing('timer', name, { ends: from(at, inMs), long: minutes * MINUTE }),
  rings = (kind: 'alarm' | 'reminder', words: string, at: Date, inMs = SOON) =>
    thing(kind, words, { at: from(at, inMs), zone: 'Europe/London' })
const SIX = new Date('2026-12-30T18:00:00'),
  SEVEN = new Date('2026-12-31T07:00:00'),
  LATER = new Date('2026-12-30T18:20:00'),
  MAYA = thing('person', 'Maya', { from: { at: '2026-12-28T10:00:00Z', by: 'signed' } }, 4_000)
const isThere = (there: boolean, more: object = {}): Pick<Facts, 'mac'> => ({
  mac: { facts: () => ({ awake: true, shared: false, sounds: [], there, ...more }) },
})
const ZOOM = { app: 'us.zoom.xos', name: 'zoom.us', plays: 1, hears: 1, call: { since: 1, is: 'meeting' } }

const then = (things: Thing[], facts: Partial<Facts>, does: (it: Outside) => Promise<void>): Moment => ({
  facts: { things: [MAYA, ...things], ...facts },
  notch: does,
})
/** Signed over another app, and this Mac does it at once. */
const atOnce = (words: string, said: string, sees: string, facts: Partial<Facts> = {}): Moment => ({
  facts: {
    ...facts,
    mac: {
      here: () => ({ cursor: 'nowhere', app: 'Slack', target: 'Slack' }),
      doHere: (name) => ({
        did:
          name === 'apps'
            ? { said: JSON.stringify({ installed: ['Slack', 'Notes', 'Pages'] }) }
            : { said, ...(name === 'hide' && { undo: { does: 'show', with: { these: ['Notes'] } } }) },
      }),
    },
  },
  async notch(it) {
    if (document.documentElement.dataset.over === undefined) await it.press('Sign')
    else it.tell('start', { cursor: 'nowhere', app: 'Slack', target: 'Slack', top: TOP })
    await it.signs(words)
    await it.sees(sees)
  },
})
/** This Mac opens whatever it's told to. */
const opens: Partial<Facts> = {
  mac: {
    here: () => ({ cursor: 'nowhere', app: 'Mail', target: 'Mail' }),
    doHere: (name, { what }) => ({
      did: {
        said:
          name === 'apps'
            ? JSON.stringify({ installed: ['Slack', 'Notes', 'Calendar'] })
            : name === 'open'
              ? `${appAt(String(what)) ?? String(what)} is open`
              : 'Everything is dark',
      },
    }),
  },
}
const told = (words: string, its: string, facts: Partial<Facts> = {}): Moment => ({
  ...atOnce(words, '', its),
  facts: { ...opens, ...facts },
})
/** What they said once, for always. */
const TEACH = 'When I sign good morning, open my calendar and Slack.',
  GOOD_MORNING = thing('trick', 'open my calendar and Slack', { name: 'Good morning' })
const sees = (words: string) => async (it: Outside) => it.sees(words)
/** It came at that hour this morning, and this is what came of it. */
const CALENDAR = { app: 'Google Calendar', logo: 'googlecalendar' },
  LATE = new Date('2026-12-30T11:00:00'),
  ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone
const came = (words: string, hour: string, its: Partial<Job>, more: object = {}) => {
  const at = new Date(`2026-12-30T${hour}:00`).toISOString(),
    already = job(words, { madeAt: at, stoodAt: at, says: 'Here it is.', ...its }),
    next = new Date(`2026-12-31T${hour}:00`).toISOString()
  return {
    job: already,
    one: thing('routine', words, { at: next, zone: ZONE, every: { at: hour }, ran: already.id, ...more }),
  }
}
const ON_TODAY = came('Show me what’s on today', '08:00', {
    steps: [{ id: 'looks', says: 'Look at your day', stands: 'done', looks: true, ...CALENDAR }],
    looked: [{ says: 'Your calendar', ...CALENDAR }],
    rows: [
      { what: 'Priya', when: '10:00', ...CALENDAR },
      { what: 'Lunch with Maya', when: '13:00', ...CALENDAR },
    ],
  }),
  LETTERS = came('Show me new letters from people', '09:00', {
    steps: [{ id: 'looks', says: 'Look for new letters', stands: 'done', looks: true, app: 'Gmail', logo: 'gmail' }],
    looked: [{ says: 'Your inbox', app: 'Gmail', logo: 'gmail' }],
    rows: [
      { what: 'Photos from Sunday', who: 'Tola', app: 'Gmail', logo: 'gmail' },
      { what: 'Lunch on Friday', who: 'Maya', app: 'Gmail', logo: 'gmail' },
    ],
  }),
  TWICE = came(
    'Show me what’s on today',
    '08:00',
    {
      stands: 'asking',
      says: undefined as never,
      needs: { app: 'googlecalendar', name: 'Google Calendar', id: 'calendar' },
    },
    { paused: true, failed: 2 },
  )
const missed = (all: { job: Job; one: Thing }[], more: Thing[], does: (it: Outside) => Promise<void>): Moment =>
  then([...all.map(({ one }) => one), ...more], { ...isThere(true), at: LATE, jobs: all.map((one) => one.job) }, does)
/** The light comes a little after the card. */
const later = (ms: number) =>
  new Promise<void>((over) => {
    setTimeout(over, ms)
  })

export default {
  ...LOOKOUT,
  ...REMIND,
  ...PEOPLE,
  ...SIGNED_FORM,
  ...EVENING,
  ...FIND,
  done: then([timer(NOW, SOON, 8)], isThere(false), sees('minutes are over')),
  near: then([], isThere(true), async (it) => {
    // A page only knows it from what they do in it.
    document.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 400, clientY: 500 }))
    it.comes({ things: [MAYA, timer(new Date(), SOON, 8)] })
    await it.sees('Your timer is done')
  }),
  call: then([timer(NOW, SOON, 8)], isThere(false, { sounds: [ZOOM] }), sees('Your timer is done')),
  unseen: then([timer(LATER, -24 * MINUTE, 8)], { ...isThere(true), at: LATER }, sees('Pasta')),
  alarm: then([rings('alarm', 'Leave for the airport', SEVEN, 0)], { ...isThere(false), at: SEVEN }, async (it) => {
    await it.sees('Your alarm')
    await later(1_200)
  }),
  due: then([rings('reminder', 'Call Maya', SIX, 0)], { ...isThere(true), at: SIX }, sees('Your reminder')),
  first: orders(FLIGHT, [going(LOOKS), going(FOUND, WRITES), going(FOUND, IN_IT), done(FOUND, IN_IT, IS_SET)], '6:40'),
  orders: orders(FLIGHT, [going(LOOKS), done(FOUND, ORDERED, IN_IT, IS_SET)], 'gave me orders'),
  half: orders(FLIGHT, [going(LOOKS), going(FOUND, WRITES), done(FOUND, NOT_IN_IT, IS_SET)], 'didn’t do it'),
  which: orders(
    FLIGHT,
    [
      going(LOOKS),
      {
        stands: 'asking',
        steps: [{ ...FOUND, source: undefined }],
        question: { says: 'Which flight?', choices: ['Lisbon, Monday 9:40', 'Porto, Sunday 18:20'] },
      },
    ],
    'Which flight?',
  ),
  stop: orders(
    FLIGHT,
    [going(LOOKS), going(FOUND, WRITES), { stands: 'stopped', steps: [FOUND], says: 'Stopped. What’s done stays.' }],
    'Stopped.',
  ),
  slow: orders(FLIGHT, [going(LOOKS), going(FOUND, WRITES)], 'Google Calendar'),
  taxi: orders(
    'Order me a taxi.',
    [
      {
        stands: 'done',
        steps: [],
        says: 'I can’t order a taxi. I can open Uber.',
        links: [{ says: 'Uber', to: 'https://m.uber.com/' }],
      },
    ],
    'I can open Uber.',
  ),
  big: orders(
    HOUSE,
    [
      going({ ...IN_DRIVE, stands: 'doing' }),
      { stands: 'stuck', steps: [IN_DRIVE], says: 'That’s getting big. Go on?', again: true, isBig: true },
    ],
    'Go on',
  ),
  twice: orders(CARD, [going(drawing(0))], 'Make a', {
    after: async (it) => {
      await later(1_500)
      await it.signs(CARD)
      await it.sees('going on already')
    },
  }),
  many: orders(CARD, [going(drawing(0))], 'Make a', {
    facts: { things: [timer(NOW, 6.2 * MINUTE, 8)], thenDoes: going(LOOKS) },
    after: async (it) => {
      await later(1_200)
      await it.signs(FLIGHT)
      await it.sees('Looking in Gmail')
      it.tell('stop', null)
      await it.sees('Pasta')
      await later(800)
    },
  }),
  howfar: orders(CARD, [going(drawing(0)), going(drawing(2))], 'Make a', {
    after: async (it) => {
      await later(1_500)
      await it.signs('How far is the card?')
      await it.sees('The first two')
    },
  }),
  morning: orders(
    'Every morning at eight, show me what’s on.',
    [
      {
        stands: 'done',
        steps: [
          {
            id: `again:${ON_TODAY.one.id}`,
            says: 'Every morning, 8:00',
            stands: 'done',
            due: ON_TODAY.one.id,
            canUndo: true,
          },
          {
            id: 'looks',
            says: 'Look at that day',
            stands: 'done',
            looks: true,
            source: 'Priya at 10:00',
            when: '2026-12-31',
            ...CALENDAR,
          },
        ],
        says: 'It’s done.',
      },
    ],
    'Priya at 10:00',
  ),
  changed: orders(DINNER, [done(DINNER_IS_IN)], 'Dinner with Daniel', {
    facts: { since: AT_EIGHT },
    after: async (it) => {
      await later(1_500)
      await it.press('Undo: Dinner')
      await it.sees('changed since')
    },
  }),
  missed: missed([ON_TODAY], [], sees('You missed one')),
  three: missed(
    [ON_TODAY, LETTERS],
    [rings('reminder', 'Call Maya', new Date('2026-12-30T10:30:00'), 0)],
    sees('You missed three'),
  ),
  fails: missed([TWICE], [], sees('come twice')),
  onlyslack: atOnce('Close everything but Slack.', 'Only Slack.', 'Only Slack'),
  onlytwo: atOnce('Close everything but Slack.', 'Only Slack and Pages. It isn’t saved yet.', 'Only Slack'),
  drafts: atOnce('Show me my drafts.', 'Gmail is open in Safari', 'Gmail', { apps: [app('Gmail', 'gmail')] }),
  wake: atOnce('Wake me at seven tomorrow.', '', '7:00'),
  blue: orders(CARD, [made('Mom’s card (3)', CAKE)], 'Sign what to change', {
    facts: { files: [...CAKE, BLUE], thenDoes: makes('blue', 'Mom’s card') },
    after: async (it) => {
      await it.signs('Make it blue.')
      await it.sees('Make it blue')
      await later(1_200)
      it.comes({ does: made('Mom’s card', [BLUE]) })
      await it.sees('Add a bird')
    },
  }),
  /** Three to pick from, signed: “The second one.” */
  pick: orders(CARD, [made('Mom’s card (3)', THREE)], '3', {
    facts: { files: THREE },
    after: async (it) => {
      await later(900)
      await it.signs('The second one.')
      await it.sees('Sign what to change')
    },
  }),
  /** It's gone, and the arrow brings it back. */
  bin: orders(CARD, [made('Mom’s card (3)', CAKE)], 'Sign what to change', {
    facts: { files: CAKE },
    after: async (it) => {
      await later(900)
      await it.press('Throw it away')
      await it.sees('In the bin')
    },
  }),
  /** “It” is the card, and not the computer. */
  darker: orders(CARD, [made('Mom’s card (3)', CAKE)], 'Sign what to change', {
    facts: { files: [...CAKE, BLUE], thenDoes: makes('blue', 'Mom’s card') },
    after: async (it) => {
      await it.signs('Make it dark.')
      await it.sees('Stop')
    },
  }),
  nostart: orders(
    'Make a poster for our garage sale on Saturday.',
    [made('Garage sale', [NO_HOUR], 'The poster is there. I don’t know when it starts.')],
    'I don’t know when it starts',
    { facts: { files: [NO_HOUR, AT_TEN], thenDoes: made('Garage sale', [AT_TEN]) } },
  ),
  teach: told(TEACH, 'You sign it'),
  /** And the next day they sign it. */
  taught: told('Good morning.', 'Slack is open', { things: [GOOD_MORNING] }),
  /** Two orders in one sentence, without teaching it anything. */
  several: told('Open Slack, make it dark, and set a timer for five minutes.', 'Everything is dark'),
  help: orders('Call an ambulance.', [{}], 'I can’t call an ambulance.'),
} satisfies Moments
