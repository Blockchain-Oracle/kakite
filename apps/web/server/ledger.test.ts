import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { HEARING_A_DAY, SECONDS_A_DAY, type Who, openLedger } from './ledger.ts'

const NOON = Date.UTC(2026, 11, 26, 12)
const TOMORROW = Date.UTC(2026, 11, 27)
const TURN = 60
const { person: A_PERSON, address: AN_ADDRESS, everyone: EVERYONE } = SECONDS_A_DAY.public

const start = () => openLedger(new DatabaseSync(':memory:'))
const visitor = (person: string, address = `home of ${person}`): Who => ({ person, address, pool: 'public' })
const ana = visitor('ana')

const sign = (ledger: ReturnType<typeof start>, id: string, who: Who, seconds: number, now = NOON) => {
  const refused = ledger.addWaiting(id, who, now) ?? ledger.startTurn(id, who, TURN, now)
  if (!refused) ledger.endTurn(id, who, seconds)
  return refused
}

test('a pass costs nothing until it is used, and what was not used goes back', () => {
  const ledger = start()
  ledger.addWaiting('a', ana, NOON)
  assert.equal(ledger.leftToday(ana, NOON), A_PERSON)
  ledger.startTurn('a', ana, TURN, NOON)
  assert.equal(ledger.leftToday(ana, NOON), A_PERSON - TURN)
  ledger.endTurn('a', ana, 8)
  assert.equal(ledger.leftToday(ana, NOON), A_PERSON - 8)
})

test('nobody can end a turn for less than nothing, or for more than they took', () => {
  const ledger = start()
  sign(ledger, 'a', ana, -500)
  assert.equal(ledger.leftToday(ana, NOON), A_PERSON)
  sign(ledger, 'b', ana, 5_000)
  assert.equal(ledger.leftToday(ana, NOON), A_PERSON - TURN)
})

test('a person runs out, others do not, and it starts again at midnight', () => {
  const ledger = start()
  for (let i = 0; i < A_PERSON / TURN; i++) assert.equal(sign(ledger, `a${i}`, ana, TURN), undefined)
  assert.equal(sign(ledger, 'one more', ana, TURN), 'your-day-used')
  assert.equal(sign(ledger, 'ben', visitor('ben'), TURN), undefined)
  assert.equal(sign(ledger, 'next day', ana, TURN, TOMORROW), undefined)
})

test('a new pass from the same address does not start the day again', () => {
  const ledger = start()
  for (let i = 0; i < AN_ADDRESS / TURN; i++) sign(ledger, `s${i}`, visitor(`person ${i}`, 'one house'), TURN)
  assert.equal(sign(ledger, 'again', visitor('someone new', 'one house'), TURN), 'your-day-used')
})

test('visitors together can run out, and judges still have theirs', () => {
  const ledger = start()
  for (let i = 0; i < EVERYONE / TURN; i++) sign(ledger, `s${i}`, visitor(`person ${i}`), TURN)
  assert.equal(sign(ledger, 'late', visitor('late'), TURN), 'day-used')
  assert.equal(sign(ledger, 'judge', { ...visitor('judge'), pool: 'judge' }, TURN), undefined)
})

test('reading the same clip again is the same reading, and is not charged twice', () => {
  const ledger = start()
  assert.equal(ledger.startReading('clip careful', ana, 10, 0, NOON), undefined)
  ledger.keepJob('clip careful', 'job 1')
  assert.equal(ledger.startReading('clip careful', ana, 10, 0, NOON), undefined)
  assert.equal(ledger.leftToday(ana, NOON), A_PERSON - 10)
  assert.deepEqual(ledger.reading('clip careful', ana), { job: 'job 1', attempt: 0 })
})

test('a reading that failed is given back, and the next try is a new job', () => {
  const ledger = start()
  ledger.startReading('clip careful', ana, 10, 0, NOON)
  ledger.keepJob('clip careful', 'job 1')
  ledger.readingFailed('clip careful')
  assert.equal(ledger.leftToday(ana, NOON), A_PERSON)
  assert.deepEqual(ledger.reading('clip careful', ana), { job: undefined, attempt: 1 })
})

test('nobody can see, start or end what someone else began', () => {
  const ledger = start()
  ledger.startReading('clip careful', ana, 10, 0, NOON)
  assert.equal(ledger.reading('clip careful', visitor('ben')), undefined)
  ledger.addWaiting('pass', ana, NOON)
  assert.equal(ledger.startTurn('pass', visitor('ben'), TURN, NOON), 'not-allowed')
})

test('a first visit that got two cookies at once can still sign', () => {
  const ledger = start()
  ledger.addWaiting('pass', visitor('first cookie', 'one house'), NOON)
  assert.equal(ledger.startTurn('pass', visitor('second cookie', 'one house'), TURN, NOON), undefined)
  ledger.startCall('call', visitor('first cookie', 'one house'), NOON)
  ledger.countCall('call', visitor('second cookie', 'one house'), { heard: 60, read: 0 }, NOON + 60_000)
  assert.equal(ledger.hearingLeft(visitor('anyone', 'one house'), NOON + 60_000), HEARING_A_DAY.public.person)
  assert.equal(ledger.hearingLeft(visitor('first cookie', 'one house'), NOON + 60_000), HEARING_A_DAY.public.person - 60)
})

test('the check of the last sentence may go a little over', () => {
  const ledger = start()
  for (let i = 0; i < A_PERSON / TURN; i++) sign(ledger, `a${i}`, ana, TURN)
  assert.equal(ledger.startReading('first', ana, 10, 0, NOON), 'your-day-used')
  assert.equal(ledger.startReading('check', ana, 10, TURN, NOON), undefined)
})

test('passes cannot be collected', () => {
  const ledger = start()
  const answers = Array.from({ length: 21 }, (_, i) => ledger.addWaiting(`p${i}`, ana, NOON))
  assert.equal(answers.at(-2), undefined)
  assert.equal(answers.at(-1), 'busy')
})

test('a call counts what was heard apart from what was signed, and only ever goes up', () => {
  const ledger = start()
  assert.equal(ledger.startCall('call', ana, NOON), undefined)
  ledger.countCall('call', ana, { heard: 60, read: 12 }, NOON + 60_000)
  // A report that was late must not take anything back, and nobody hears more than time has passed.
  ledger.countCall('call', ana, { heard: 20, read: 4 }, NOON + 61_000)
  assert.equal(ledger.hearingLeft(ana, NOON + 61_000), HEARING_A_DAY.public.person - 60)
  assert.equal(ledger.leftToday(ana, NOON + 61_000), SECONDS_A_DAY.public.person - 12)
  ledger.countCall('call', ana, { heard: 99_999, read: 12 }, NOON + 100_000)
  assert.equal(ledger.hearingLeft(ana, NOON + 100_000), HEARING_A_DAY.public.person - 100)
})

test('a used-up day of listening refuses the next call, but not a signed turn', () => {
  const ledger = start()
  const after = NOON + HEARING_A_DAY.public.person * 1_000
  ledger.startCall('call', ana, NOON)
  ledger.countCall('call', ana, { heard: HEARING_A_DAY.public.person, read: 0 }, after)
  assert.equal(ledger.startCall('next', ana, after), 'your-day-used')
  assert.equal(ledger.addWaiting('turn', ana, after), undefined)
})

test('nobody can count someone else’s call', () => {
  const ledger = start()
  ledger.startCall('call', ana, NOON)
  ledger.countCall('call', visitor('stranger'), { heard: 50, read: 50 }, NOON + 60_000)
  assert.equal(ledger.hearingLeft(ana, NOON + 60_000), HEARING_A_DAY.public.person)
})
