// Somebody asked them to come, and they press Yes, No or Another time. Nobody thinks for it: a rule looks at it again and puts the answer on a card for whoever asked.
import { call, haveThem, pretend, says } from './pretend.ts'
import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { and, eq } from 'drizzle-orm'
import { db } from '../src/db/index.ts'
import { connected } from '../src/db/schema.ts'
import type { InviteSays } from '@kakite/core/inbox/thread'
import { asks, cardsIn, over } from './job-ready.ts'
import { person } from './setup.ts'

const ME = { email: 'kemi@example.com', self: true, responseStatus: 'needsAction' },
  PRIYA = { email: 'priya@example.com', displayName: 'Priya Nair' },
  LUNCH = 'lunch-with-the-whole-team-by-priya',
  STAND_UP = 'stand-up-every-monday-by-priya',
  FIRST = `${STAND_UP}-20300107T080000Z`,
  // A Tuesday far enough away, so what stands on the card says the same every day.
  START = '2030-01-08T12:30:00+01:00'
type Lies = { id: string; summary: string; start: object; end: object; [more: string]: unknown }
const its = (id: string, summary: string, start: string, end: string, more: object = {}): Lies => ({
  id,
  summary,
  start: { dateTime: start, timeZone: 'Africa/Lagos' },
  end: { dateTime: end, timeZone: 'Africa/Lagos' },
  creator: PRIYA,
  organizer: PRIYA,
  attendees: [ME, PRIYA, { email: 'sam@example.com' }],
  ...more,
})
const calendar = { lies: [] as Lies[] }
const { thinks, heard, did } = pretend({
  GOOGLECALENDAR_EVENTS_GET: {
    is: 'reads',
    does({ event_id: id }) {
      const one = calendar.lies.find((event) => event.id === id)
      return one ? { response_data: one } : { error: 'Not Found', status_code: 404 }
    },
  },
  GOOGLECALENDAR_PATCH_EVENT: {
    is: 'mine',
    changes: ['event_id'],
    people: ['attendees', 'send_updates'],
    place: ['calendar_id'],
    takes: { event_id: {}, calendar_id: {}, rsvp_response: {}, send_updates: {}, attendees: {} },
    does: () => ({ response_data: { id: LUNCH } }),
  },
  GMAIL_SEND_EMAIL: {
    is: 'others',
    to: ['recipient_email'],
    about: ['subject'],
    words: ['body'],
    takes: { recipient_email: {}, subject: {}, body: {} },
    does: () => ({ id: 'sent-1' }),
  },
})
beforeEach(() => {
  heard.length = did.length = thinks.length = 0
  calendar.lies = [
    its(LUNCH, 'Lunch with the whole team', START, '2030-01-08T13:30:00+01:00'),
    its(FIRST, 'Stand-up', '2030-01-07T09:00:00+01:00', '2030-01-07T09:15:00+01:00', { recurringEventId: STAND_UP }),
  ]
})
type Which = { thread?: string; one?: string; start?: string; says?: InviteSays }
/** Her invitation lies open, and this is what they say to it. */
async function answer(words: string, which: Which = {}, has: { mail?: boolean } = {}) {
  const who = await person()
  await haveThem(who.id, { who: ME.email })
  const appOf = (app: string) => and(eq(connected.owner, who.id), eq(connected.app, app)),
    [at] = await db().select({ id: connected.id }).from(connected).where(appOf('googlecalendar'))
  if (has.mail === false) await db().delete(connected).where(appOf('gmail'))
  const { thread = LUNCH, one = thread, start = START, says: is } = which
  const { id } = await asks(
    words,
    { letter: { at: at!.id, thread, invite: { one, start, inside: ME.email, ...(is && { says: is }) } } },
    Promise.resolve(who),
  )
  return { job: await over(id), cards: await cardsIn(id) }
}
const argsOf = (card: { place: unknown } | undefined) => (card!.place as { args: Record<string, unknown> }).args

test('a yes waits on a card for whoever asked them, and nobody thinks', async () => {
  const {
    job,
    cards: [card, ...more],
  } = await answer('Yes, I’ll be there.', { says: 'yes' })
  assert.equal(job.stands, 'done')
  assert.deepEqual([heard.length, more.length], [0, 0])
  assert.deepEqual(
    did.map(({ name }) => name),
    ['GOOGLECALENDAR_EVENTS_GET'],
  )
  assert.deepEqual(card!.to, [{ name: 'Priya Nair', address: 'priya@example.com' }])
  assert.deepEqual([card!.does, card!.words, card!.stands, card!.more], ['Send', 'Yes, I’ll be there.', 'waiting', []])
  const { asked, fixed } = card!.place as { asked: string; fixed: boolean }
  assert.equal(asked, 'Lunch with the whole team, 8 January at half past twelve.')
  assert.equal(fixed, true)
  assert.deepEqual(argsOf(card), {
    calendar_id: ME.email,
    event_id: LUNCH,
    rsvp_response: 'accepted',
    send_updates: 'all',
  })
})

test('one yes is for all of them when it comes again and again, and only for the one when that’s the only open one', async () => {
  const start = '2030-01-07T09:00:00+01:00',
    all = await answer('No, I can’t make it.', { thread: STAND_UP, one: FIRST, start, says: 'no' }),
    one = await answer('Maybe.', { thread: FIRST, one: FIRST, start, says: 'maybe' })
  assert.deepEqual(
    [all, one].map(({ cards: [card] }) => [argsOf(card).event_id, argsOf(card).rsvp_response]),
    [
      [STAND_UP, 'declined'],
      [FIRST, 'tentative'],
    ],
  )
  assert.match((all.cards[0]!.place as { asked: string }).asked, /^Stand-up, 7 January at nine, and again after/)
  assert.equal(heard.length, 0)
})

test('she moved it or called it off meanwhile: nobody says yes to what they never saw', async () => {
  calendar.lies[0]!.start = { dateTime: '2030-01-08T14:00:00+01:00' }
  const moved = await answer('Yes, I’ll be there.', { says: 'yes' })
  calendar.lies[0]!.status = 'cancelled'
  const off = await answer('Yes, I’ll be there.', { says: 'yes' })
  calendar.lies = []
  const silent = await answer('Yes, I’ll be there.', { says: 'yes' })
  assert.deepEqual(
    [moved, off, silent].map(({ job, cards }) => [job.shows.says, cards.length]),
    [
      ['Priya moved it meanwhile.', 0],
      ['Priya called it off.', 0],
      ['googlecalendar doesn’t show me that invitation right now.', 0],
    ],
  )
  assert.equal(heard.length, 0)
})

test('their own words go to her as an email, under what she asked', async () => {
  const {
    cards: [card],
  } = await answer('Can we do it at two?')
  assert.equal(heard.length, 0)
  assert.deepEqual(card!.to, [{ name: 'Priya Nair', address: 'priya@example.com' }])
  assert.deepEqual(
    [card!.does, card!.words, card!.about, card!.app],
    ['Send', 'Can we do it at two?', 'Lunch with the whole team', 'gmail'],
  )
  assert.equal((card!.place as { asked: string }).asked, 'Lunch with the whole team, 8 January at half past twelve.')
})

test('with no mailbox somebody thinks how the words get there, and a yes from them looks the same', async () => {
  let event = ''
  thinks.push(({ input }) => {
    event = /lunch[\w-]*/.exec(JSON.stringify(input))?.[0] ?? ''
    return [
      call(
        'GOOGLECALENDAR_PATCH_EVENT',
        { kakite_says: 'Say yes', calendar_id: ME.email, event_id: LUNCH, rsvp_response: 'accepted' },
        'c1',
      ),
    ]
  })
  thinks.push(() => [says('It waits for your yes.')])
  const {
    cards: [card],
  } = await answer('I’ll come, and I bring cake', {}, { mail: false })
  assert.ok(heard.length > 0)
  assert.ok(event)
  assert.deepEqual([card!.does, card!.words, card!.to[0]!.name], ['Send', 'Yes, I’ll be there.', 'Priya Nair'])
})
