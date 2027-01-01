import assert from 'node:assert/strict'
import { test } from 'node:test'
import { besideEntered, enteredFor, isOnlyEntered, withoutIt } from '../../src/day/entered.ts'
import type { Event } from '../../src/day/event.ts'
import { clockOf } from '../../src/day/says.ts'
import type { Job, Step } from '../../src/kept/job.ts'

const ZONE = 'Africa/Lagos',
  /** Lagos is an hour ahead. */ DINNER: Step = {
    id: 'day-puts',
    says: 'Dinner',
    stands: 'done',
    app: 'Google Calendar',
    logo: 'googlecalendar',
    at: 'calendar-1',
    when: '2027-01-02T18:00:00.000Z',
    until: '2027-01-02T21:00:00.000Z',
    canUndo: true,
  },
  ANSWER: Step = {
    id: 'letter-answers',
    says: 'Answer Daniel',
    stands: 'waits',
    app: 'Gmail',
    logo: 'gmail',
    card: 'c1',
  },
  LOOKED: Step = {
    id: 'looked',
    says: 'Read it',
    stands: 'done',
    looks: true,
    app: 'Google Calendar',
    logo: 'googlecalendar',
  },
  LETTER = { at: 'mail-1', thread: 't1' }
const job = (id: string, steps: Step[], more: Partial<Job> = {}): Job => ({
  id,
  n: 1,
  asked: 'Put dinner in my calendar.',
  stands: 'done',
  steps,
  madeAt: '2026-12-30T10:00:00.000Z',
  stoodAt: '2026-12-30T10:00:01.000Z',
  letter: LETTER,
  ...more,
})
const event = (title: string, from: string, until: string): Event => ({
  id: title,
  at: 'calendar-1',
  app: 'googlecalendar',
  title,
  start: `2027-01-02T${from}:00.000Z`,
  end: `2027-01-02T${until}:00.000Z`,
})
/** "19:00", or "7:00 PM" where this runs. */
const SEVEN = clockOf(Date.parse(DINNER.when!), ZONE),
  here = { now: Date.parse('2026-12-30T12:00:00Z'), zone: ZONE }

test('the newest entry for that letter, and nobody else’s', () => {
  const again = { ...DINNER, says: 'Dinner with Daniel' },
    jobs = [
      job('old', [DINNER]),
      job('new', [LOOKED, again, ANSWER], { madeAt: '2026-12-30T11:00:00.000Z' }),
      job('other', [DINNER], { letter: { at: 'mail-1', thread: 't2' }, madeAt: '2026-12-30T11:30:00.000Z' }),
    ]
  assert.deepEqual(enteredFor({ thread: { at: 'mail-1', id: 't1' } }, jobs), { job: 'new', step: again })
  assert.equal(enteredFor({ thread: { at: 'mail-2', id: 't1' } }, jobs), undefined)
  assert.equal(enteredFor({ job: 'other' }, jobs)?.job, 'other')
  // That was only read, and the other one is still at it.
  assert.equal(enteredFor({ job: 'a' }, [job('a', [LOOKED, { ...DINNER, stands: 'doing' }, ANSWER])]), undefined)
})

test('“Put dinner in my calendar” isn’t an answer, and “no” from the calendar is something to look at', () => {
  assert.ok(isOnlyEntered(job('a', [LOOKED, DINNER])))
  assert.ok(isOnlyEntered(job('a', [{ ...DINNER, stands: 'undone' }])))
  for (const its of [
    job('a', [DINNER, ANSWER]),
    job('a', [{ ...DINNER, stands: 'no' }]),
    job('a', [LOOKED]),
    job('a', [DINNER], { stands: 'asking' }),
  ])
    assert.ok(!isOnlyEntered(its))
})

test('it stands in the strip once, between the rest of that day', () => {
  const day = [event('Market', '09:00', '12:00'), event('Dinner', '18:00', '21:00')],
    its = besideEntered(DINNER, day, here)
  assert.equal(its.about, `Dinner, ${SEVEN}`)
  assert.equal(its.put, 'Dinner')
  assert.deepEqual(
    its.strip.bars.map(({ name }) => name),
    ['Market'],
  )
  assert.equal(Math.round(its.strip.mark!.width * 15), 3)
  assert.match(its.told, /^Dinner, .*Market/)
  // Another dinner at another hour stays.
  assert.equal(withoutIt([event('Dinner', '12:00', '13:00')], DINNER).length, 1)
})

test('a long name isn’t cut off: it stands above the strip', () => {
  const its = besideEntered({ ...DINNER, says: 'Dinner with Daniel and everybody' }, [], here)
  assert.equal(its.put, '')
  assert.equal(its.about, `Dinner with Daniel and everybody, ${SEVEN}`)
})

test('a whole day has no hour', () => {
  const { until: _, ...whole } = { ...DINNER, says: 'Trip', when: '2027-01-02' },
    its = besideEntered(whole, [], here)
  assert.equal(its.about, 'Trip')
  assert.equal(its.strip.day, '2027-01-02')
  assert.equal(its.strip.mark, undefined)
})
