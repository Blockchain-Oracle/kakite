// Your sentence turns into the things it was about, one line each (rules 30 and 75). What can't be told apart stays one sentence.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Job, Step } from '../../src/kept/job.ts'
import { cutOf, partsOf, saidMore } from '../../src/kept/parts.ts'

test('a sentence is cut where the next order begins, and nowhere else', () => {
  const cut: [string, string[]][] = [
    ['Tell him I’ll come, and put dinner in my calendar.', ['Tell him I’ll come,', 'and put dinner in my calendar.']],
    [
      'Find my flight, put it in my calendar and wake me in time.',
      ['Find my flight,', 'put it in my calendar', 'and wake me in time.'],
    ],
    ['Make it dark. Call Mum.', ['Make it dark.', 'Call Mum.']],
    ['Book a table and then text Maya', ['Book a table', 'and then text Maya']],
    ['Put milk, eggs and bread on my list', ['Put milk, eggs and bread on my list']],
    ['Buy milk, a book and order forms', ['Buy milk, a book and order forms']],
    ['Open my calendar and Slack.', ['Open my calendar and Slack.']],
    ['Tell Maya to buy bread and call me.', ['Tell Maya to buy bread and call me.']],
    ['Put dinner at 7.30 in my calendar', ['Put dinner at 7.30 in my calendar']],
    ['What’s the weather?', ['What’s the weather?']],
  ]
  for (const [said, parts] of cut) assert.deepEqual(cutOf(said), parts)
})
test('more than five orders are a list, and nobody follows a list line by line', () => {
  const many = 'Open Slack, open Gmail, open Zoom, open Notes, open Maps, open Mail'
  assert.deepEqual(cutOf(many), [many])
})

const step = (says: string, more: Partial<Step> = {}): Step => ({ id: says, says, stands: 'done', ...more }),
  of = (asked: string, stands: Job['stands'], ...steps: Step[]) =>
    partsOf({ asked, stands, steps }).map(({ is, steps: its }) => [is, ...its.map(({ says }) => says)])
const FLIGHT = 'Find my flight, put it in my calendar and wake me in time.',
  MAIL = step('Your flight', { looks: true, source: 'The email about your flight', app: 'Gmail' }),
  DAY = step('Flight to Lisbon, Monday at 9:40', { app: 'Google Calendar' }),
  ALARM = step('Alarm, 6:40')

test('each part shows what became of it, as it goes on', () => {
  assert.deepEqual(of(FLIGHT, 'going'), [['now'], ['waits'], ['waits']])
  // It still looks. Until it goes on with the next one nobody knows if that was all of it.
  assert.deepEqual(of(FLIGHT, 'going', MAIL), [['now'], ['waits'], ['waits']])
  assert.deepEqual(of(FLIGHT, 'going', MAIL, { ...DAY, stands: 'doing' }), [
    ['did', MAIL.says],
    ['now', DAY.says],
    ['waits'],
  ])
  assert.deepEqual(of(FLIGHT, 'done', MAIL, DAY, ALARM), [
    ['did', MAIL.says],
    ['did', DAY.says],
    ['did', ALARM.says],
  ])
})
test('the order it was done in doesn’t matter when the words say which one it is', () => {
  assert.deepEqual(of('Tell him I’ll come, and put dinner in my calendar.', 'going', DAY), [['now'], ['did', DAY.says]])
  assert.deepEqual(of(FLIGHT, 'going', ALARM), [['now'], ['waits'], ['did', ALARM.says]])
})
test('one sentence with several things keeps them all together', () => {
  assert.deepEqual(
    of('Ask Daniel, Maya and Sam which evening.', 'waits', step('To Daniel'), step('To Maya'), step('To Sam')),
    [['did', 'To Daniel', 'To Maya', 'To Sam']],
  )
})
test('after Stop what never began is left, and what didn’t work stays in sight', () => {
  assert.deepEqual(of(FLIGHT, 'stopped', MAIL, DAY), [['did', MAIL.says], ['did', DAY.says], ['left']])
  assert.deepEqual(of('Put dinner in my calendar.', 'done', { ...DAY, stands: 'no' }), [['did', DAY.says]])
  // The same once more, and it went: only that one counts.
  assert.deepEqual(
    of('Put dinner in my calendar.', 'done', { ...DAY, id: 'a', stands: 'no' }, { ...DAY, id: 'b', retries: ['a'] }),
    [['did', DAY.says]],
  )
})
test('a question isn’t a thing: its answer is what came of it', () => {
  const looked = step('The weather', { looks: true, source: 'The web' })
  assert.deepEqual(of('What’s the weather?', 'done', looked), [['said']])
})
test('what the things say already isn’t said once more, and anything else is', () => {
  const asked = 'Put dinner with Daniel in my calendar.',
    steps = [step('Dinner with Daniel, Saturday at 7', { app: 'Google Calendar' })]
  assert.equal(saidMore({ asked, steps, says: 'Dinner with Daniel is in your calendar.' }), undefined)
  assert.equal(saidMore({ asked, steps, says: 'It’s done.' }), undefined)
  // Only from where the new thing begins.
  assert.equal(
    saidMore({ asked, steps, says: 'It’s in your calendar. You have football then too.' }),
    'You have football then too.',
  )
  assert.equal(
    saidMore({ asked, steps, says: 'You have football then too. It’s done.' }),
    'You have football then too. It’s done.',
  )
  assert.equal(saidMore({ asked, steps }), undefined)
})
