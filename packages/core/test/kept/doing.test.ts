// "No, the other one" is about what was last, whoever did it: a job, or a plain rule that was done in a moment.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { doingNow } from '../../src/kept/doing.ts'
import type { Job } from '../../src/kept/job.ts'

const AT = Date.parse('2027-01-01T10:00:00Z'),
  job = { id: 'a', asked: 'Find my flight', stands: 'done', steps: [], says: 'It’s at nine.' } as unknown as Job,
  did = { asked: 'Open Discord', said: 'Discord is open.', at: AT }
const at = (stoodAt: number) => ({ ...job, stoodAt: new Date(stoodAt).toISOString() })

test('what a plain rule did is told to whoever thinks next', () => {
  assert.deepEqual(doingNow({ did }), { asked: 'Open Discord', said: 'Discord is open.' })
  assert.equal(doingNow({}), undefined)
})
test('a job and a rule: whichever was last', () => {
  assert.equal(doingNow({ did, job: at(AT - 1_000) })?.asked, 'Open Discord')
  assert.equal(doingNow({ did, job: at(AT + 1_000) })?.asked, 'Find my flight')
})
test('what lies in front of them comes before both', () => {
  assert.equal(doingNow({ did, file: { name: 'Plan.pdf', asked: 'Make a plan' } })?.asked, 'Make a plan')
  // What somebody attached wasn't made here.
  assert.match(
    doingNow({ file: { name: 'Rent', asked: 'What did Tola attach?', outOf: 'Gmail' } })!.said,
    /somebody attached in Gmail/,
  )
  assert.match(doingNow({ did, reads: 'not-kept' })!.said, /can’t read them/)
  const lies = { asked: 'Put all the adverts away', said: '38 emails' }
  assert.equal(doingNow({ did, job: at(AT + 1_000), lies }), lies)
})
