// Undo of something in their calendar: it's read there once more first. The answers look like the calendar's real ones (context/tools/apps/changed.mjs).
import { eq } from 'drizzle-orm'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { db } from '../src/db/index.ts'
import { connected } from '../src/db/schema.ts'
import { asks, over } from './job-ready.ts'
import { call, pretend, says } from './pretend.ts'

type Event = Record<string, unknown>
const at = (hour: number) => ({ dateTime: `2027-01-02T${hour}:00:00+01:00`, timeZone: 'Africa/Lagos' }),
  DINNER: Event = {
    id: 'ahrjo10dj80qsfe24blbdghpsk',
    summary: 'Dinner',
    status: 'confirmed',
    start: at(19),
    end: at(20),
    updated: '2027-01-01T12:45:16.942Z',
  }
const NOT_THERE = { error: 'Not Found', status_code: 404 },
  BUSY = { error: 'Try again later', status_code: 503 }

/** Dinner is in the calendar, and the brain has said so. `now`: how it lies there when it's read again. */
async function dinner(now: () => Event, takes: () => unknown = () => ({ response_data: { status: 'success' } })) {
  const its = pretend({
    GOOGLECALENDAR_CREATE_EVENT: { is: 'mine', does: () => ({ response_data: DINNER, warning: null }) },
    GOOGLECALENDAR_PATCH_EVENT: {
      is: 'mine',
      changes: ['event_id'],
      does: () => ({ ...DINNER, start: at(18), end: at(19) }),
    },
    GOOGLECALENDAR_EVENTS_GET: { is: 'reads', does: now },
    GOOGLECALENDAR_DELETE_EVENT: { is: 'gone', changes: ['event_id'], does: takes },
  })
  const job = await asks('Put dinner in my calendar')
  its.thinks.push(
    () => [call('GOOGLECALENDAR_CREATE_EVENT', { calendar_id: 'family' })],
    () => [says('It’s in your calendar.')],
  )
  await over(job.id)
  const undo = async (step = 'call_GOOGLECALENDAR_CREATE_EVENT') => {
    await job.mine.do({ do: 'undo', id: job.id, step })
    return over(job.id)
  }
  return { ...its, ...job, undo, done: () => its.did.map(({ name }) => name.replace('GOOGLECALENDAR_', '')) }
}

test('nobody touched it: it’s out, and no AI was asked', async () => {
  const { undo, done, did, heard } = await dinner(() => ({ ...DINNER, updated: '2027-01-01T13:00:00.000Z' })),
    now = await undo()
  assert.deepEqual(done(), ['CREATE_EVENT', 'EVENTS_GET', 'DELETE_EVENT'])
  assert.deepEqual(did.at(-1)!.args, { event_id: DINNER.id, calendar_id: 'family', send_updates: 'none' })
  assert.deepEqual(
    [now.stands, now.shows.says, now.steps.map(({ stands, canUndo }) => [stands, canUndo]), heard.length],
    ['done', 'It’s out of googlecalendar.', [['undone', false]], 2],
  )
})

test('somebody moved it: both stand there, and only a yes takes it out', async () => {
  const { undo, done, mine, id, heard } = await dinner(() => ({ ...DINNER, start: at(20), end: at(21) })),
    asked = await undo()
  assert.equal(asked.stands, 'asking')
  const { question } = asked.shows
  assert.deepEqual(
    [question?.says, question?.choices, question?.since?.was.at, question?.since?.is.at],
    [
      'It was changed since. Take it out anyway?',
      ['Leave it', 'Take it out'],
      '2027-01-02T18:00:00.000Z',
      '2027-01-02T19:00:00.000Z',
    ],
  )
  await mine.do({ do: 'say', id, words: 'Leave it' })
  const left = await over(id)
  assert.deepEqual(
    [left.stands, left.shows.says, left.undoing, left.steps.map(({ stands, canUndo }) => [stands, canUndo])],
    ['done', 'I left it as it is.', [], [['done', true]]],
  )
  assert.deepEqual(done(), ['CREATE_EVENT', 'EVENTS_GET'])
  // The arrow is still there, and this time it goes.
  await undo()
  await mine.do({ do: 'say', id, words: 'Yes' })
  const now = await over(id)
  assert.deepEqual([done().at(-1), now.stands, now.steps[0]!.stands], ['DELETE_EVENT', 'done', 'undone'])
  assert.equal(heard.length, 2)
})

test('the calendar doesn’t answer: nothing is taken out, and it can be tried again', async () => {
  let isBack = false
  const { undo, done } = await dinner(() => (isBack ? DINNER : BUSY)),
    now = await undo()
  assert.deepEqual([now.stands, now.steps[0]!.canUndo, done()], ['done', true, ['CREATE_EVENT', 'EVENTS_GET']])
  assert.match(now.shows.says!, /didn’t answer, so I left it as it is/)
  isBack = true
  assert.equal((await undo()).steps[0]!.stands, 'undone')
})

test('it’s gone there already, in both ways an app says so', async () => {
  for (const gone of [{ ...DINNER, status: 'cancelled' }, NOT_THERE]) {
    const { undo, done } = await dinner(() => gone),
      now = await undo()
    assert.deepEqual([now.steps[0]!.stands, done().length], ['undone', 2])
    assert.match(now.shows.says!, /gone from .* already/)
  }
})

test('somebody else is in it now, and would get an email: after the yes it goes the long way', async () => {
  const { undo, done, mine, id, thinks, heard } = await dinner(() => ({
    ...DINNER,
    attendees: [{ email: 'me@example.com', self: true }, { email: 'daniel@example.com' }],
  }))
  assert.deepEqual((await undo()).shows.question?.since?.is.who, ['daniel@example.com'])
  thinks.push(() => [says('Shall I tell Daniel?')])
  await mine.do({ do: 'say', id, words: 'Take it out' })
  await over(id)
  assert.match(JSON.stringify(heard.at(-1)!.input), /Put back exactly this/)
  assert.deepEqual([done().at(-1), heard.length], ['EVENTS_GET', 3])
})

test('what Kakite changed itself isn’t somebody else’s change', async () => {
  const { thinks, mine, id, undo, done } = await dinner(() => ({ ...DINNER, start: at(18), end: at(19) }))
  thinks.push(
    () => [call('GOOGLECALENDAR_PATCH_EVENT', { event_id: DINNER.id, calendar_id: 'family' })],
    () => [says('It’s at six now.')],
  )
  await mine.do({ do: 'say', id, words: 'Make it at six' })
  await over(id)
  const now = await undo()
  assert.deepEqual([now.stands, now.steps[0]!.stands, done().at(-1)], ['done', 'undone', 'DELETE_EVENT'])
})

test('they said never to take things away there, so our own hand doesn’t either', async () => {
  const { undo, thinks, owner, done } = await dinner(() => DINNER)
  await db()
    .update(connected)
    .set({ may: { gone: 'never' } } as Partial<typeof connected.$inferInsert>)
    .where(eq(connected.owner, owner))
  thinks.push(() => [says('I may not do that there.')])
  await undo()
  assert.deepEqual(done(), ['CREATE_EVENT'])
})
