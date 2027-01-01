import { pretend, says, haveThem } from './pretend.ts'
import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { and, eq } from 'drizzle-orm'
import { db } from '../src/db/index.ts'
import { connected } from '../src/db/schema.ts'
import { asks, cardsIn, over, until } from './job-ready.ts'
import { person } from './setup.ts'

/** Saturday in a week, at seven in the evening in Lagos, where they are: that's an hour later than in Greenwich. */
const DAY = new Date(Date.now() + 9 * 86_400_000)
DAY.setUTCDate(DAY.getUTCDate() + ((6 - DAY.getUTCDay() + 7) % 7))
const SATURDAY = DAY.toISOString().slice(0, 10),
  ON_IT = DAY.toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long' }),
  LETTER = {
    messages: [
      {
        messageId: 'm1',
        sender: 'Daniel Berg <daniel@example.com>',
        subject: 'Re: My brother',
        to: 'kemi@example.com',
        messageText: `My brother cooks on ${ON_IT} at seven. Are you coming?`,
        messageTimestamp: new Date(Date.now() - 86_400_000).toISOString(),
        labelIds: ['INBOX'],
      },
    ],
  },
  /** What lies in their calendar. */ lies = new Map<string, Record<string, unknown>>(),
  calendar = { fails: false }
const { thinks, heard, did } = pretend({
  GMAIL_FETCH_MESSAGE_BY_THREAD_ID: { is: 'reads', takes: { thread_id: {} }, does: () => LETTER },
  GMAIL_REPLY_TO_THREAD: {
    is: 'others',
    to: ['recipient_email'],
    words: ['message_body'],
    takes: { thread_id: {}, message_body: {}, recipient_email: {} },
    does: () => ({ id: 'sent-1' }),
  },
  GOOGLECALENDAR_CREATE_EVENT: {
    is: 'mine',
    people: ['attendees'],
    does({ summary, start_datetime: start, end_datetime: end, timezone }) {
      if (calendar.fails) return { error: 'That calendar is read only', status_code: 403 }
      const its = {
        id: `event${lies.size + 1}`,
        summary,
        start: { dateTime: start, timeZone: timezone },
        end: { dateTime: end, timeZone: timezone },
      }
      lies.set(its.id, its)
      return { response_data: its }
    },
  },
  GOOGLECALENDAR_EVENTS_GET: {
    is: 'reads',
    does: ({ event_id: id }) => ({ response_data: lies.get(String(id)) }),
  },
  GOOGLECALENDAR_DELETE_EVENT: {
    is: 'gone',
    changes: ['event_id'],
    does: ({ event_id: id }) => (lies.delete(String(id)) ? { ok: true } : { error: 'Not found', status_code: 404 }),
  },
})
const writes = (text: string) => () => [
  says(
    JSON.stringify({
      is: 'words',
      took_back: [],
      for: 'friends',
      to: '',
      sounds: 'warm',
      name: '',
      saved: [],
      text,
      look: [],
      selected_in: 'en',
      language: 'en',
      other: '',
    }),
  ),
]
beforeEach(() => {
  heard.length = did.length = thinks.length = 0
  lies.clear()
  calendar.fails = false
})
/** Daniel's letter lies open, and they have these apps. */
async function answer(words: string, more: object = {}, without?: string) {
  const who = await person()
  await haveThem(who.id, { who: 'kemi@example.com' })
  if (without)
    await db()
      .delete(connected)
      .where(and(eq(connected.owner, who.id), eq(connected.app, without)))
  const [its] = await db()
    .select({ id: connected.id })
    .from(connected)
    .where(and(eq(connected.owner, who.id), eq(connected.app, 'gmail')))
  return asks(words, { letter: { at: its!.id, thread: 't1' }, ...more }, Promise.resolve(who))
}
const entered = () => did.filter(({ name }) => name === 'GOOGLECALENDAR_CREATE_EVENT').map(({ args }) => args),
  ENTRY = {
    calendar_id: 'primary',
    summary: 'Dinner',
    start_datetime: `${SATURDAY}T19:00:00`,
    end_datetime: `${SATURDAY}T22:00:00`,
    timezone: 'Africa/Lagos',
    send_updates: 'none',
    create_meeting_room: false,
    exclude_organizer: true,
  }

test('the answer goes on a card, and dinner into the calendar, and only the small one wrote', async () => {
  thinks.push(writes('I’ll come.'))
  const { id } = await answer('Tell him I’ll come, and put dinner in my calendar.', { signed: true }),
    job = await over(id),
    [card] = await cardsIn(id)
  assert.equal(job.stands, 'done')
  assert.equal(heard.length, 1)
  // The calendar isn't for him, so the one who writes never hears of it.
  assert.doesNotMatch(JSON.stringify(heard[0]!.input), /put dinner/i)
  assert.equal(card?.words, 'I’ll come.')
  assert.equal(card?.stands, 'waiting')
  assert.deepEqual(entered(), [ENTRY])
  const [step] = job.steps.filter(({ looks, card: its }) => !looks && !its)
  assert.equal(step?.says, 'Dinner')
  assert.equal(step?.stands, 'done')
  assert.equal(step?.when, `${SATURDAY}T18:00:00.000Z`)
  assert.equal(step?.until, `${SATURDAY}T21:00:00.000Z`)
})

test('undo takes dinner out again, and the answer still waits', async () => {
  const { id, mine } = await answer('I’ll come. Put dinner in my calendar.'),
    job = await over(id),
    step = job.steps.find(({ says: its }) => its === 'Dinner')!
  assert.equal(heard.length, 0)
  assert.equal((await cardsIn(id))[0]?.words, 'I’ll come.')
  assert.equal(lies.size, 1)
  await mine.do({ do: 'undo', id, step: step.id })
  const after = await until(id, ({ steps }) => steps.some(({ stands }) => stands === 'undone'))
  assert.equal(after.stands, 'done')
  assert.equal(lies.size, 0)
  assert.equal((await cardsIn(id))[0]?.stands, 'waiting')
  assert.equal(heard.length, 0)
})

test('only the calendar: nobody thinks, and nothing is written to him', async () => {
  const { id } = await answer('Put dinner in my calendar.', { signed: true }),
    job = await over(id)
  assert.equal(job.stands, 'done')
  assert.equal(heard.length, 0)
  assert.equal((await cardsIn(id)).length, 0)
  assert.deepEqual(entered(), [ENTRY])
})

test('the calendar doesn’t take it: the answer stands on its card all the same, and the other one says so', async () => {
  calendar.fails = true
  const { id } = await answer('I’ll come. Put dinner in my calendar.'),
    job = await over(id)
  assert.equal(job.stands, 'done')
  assert.equal(heard.length, 0)
  assert.equal((await cardsIn(id)).length, 1)
  assert.equal(job.steps.find(({ says: its }) => its === 'Dinner')?.stands, 'no')
})

test('another time than his, or no calendar at all: somebody thinks, and nothing went anywhere', async () => {
  for (const [words, without] of [
    ['Yes, but at eight. Put it in my calendar.'],
    ['I’ll come. Put dinner in my calendar.', 'googlecalendar'],
  ] as const) {
    heard.length = 0
    thinks.push(() => [says('Seven or eight?')])
    const { id } = await answer(words, {}, without)
    await over(id)
    assert.equal(heard.length, 1, words)
    assert.match(JSON.stringify(heard[0]!.input), /lay open in front of them/)
    assert.equal((await cardsIn(id)).length, 0)
    assert.deepEqual(entered(), [])
  }
})

test('with no letter open it’s enough to say what and when', async () => {
  const { id } = await asks(`Put dinner with Daniel in my calendar on ${ON_IT} at seven.`),
    job = await over(id)
  assert.equal(job.stands, 'done')
  assert.equal(heard.length, 0)
  assert.deepEqual(entered(), [{ ...ENTRY, summary: 'Dinner with Daniel' }])
  thinks.push(() => [says('When is it?')])
  await over((await asks('Put dinner in my calendar.')).id)
  assert.equal(heard.length, 1)
})
