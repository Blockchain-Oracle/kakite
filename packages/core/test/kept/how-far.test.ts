// "How far is the card?": only what its own steps say.
import assert from 'node:assert/strict'
import test from 'node:test'
import { howFar, makingIn } from '../../src/kept/how-far.ts'
import { jobLine } from '../../src/kept/job-line.ts'
import type { Job, Step } from '../../src/kept/job.ts'
import { partsOf } from '../../src/kept/parts.ts'

const three: Step = { id: 'a', says: 'Mom’s card (3)', stands: 'doing', looks: true, makes: 3, made: 0 },
  job = (steps: Step[], more: Partial<Job> = {}) =>
    ({ id: 'j', asked: 'Make a birthday card for my mom.', stands: 'going', steps, ...more }) as Job
const line = (made: number, all = 3) => howFar({ name: 'Mom’s card', all, made })

test('it counts what’s there, and says what it’s at', () => {
  assert.equal(line(0), 'I’m making all three at once. None is done yet.')
  assert.equal(line(1), 'The first one is done. I’m making the other two.')
  assert.equal(line(2), 'The first two are done. I’m making the third.')
  assert.equal(line(3), 'All three are done. I’m putting them together.')
  assert.equal(line(1, 2), 'The first one is done. I’m making the second.')
})
test('only while it makes several', () => {
  assert.deepEqual(makingIn(job([three])), { name: 'Mom’s card', all: 3, made: 0 })
  assert.equal(jobLine(job([three])), 'Making three')
  assert.equal(makingIn(job([{ ...three, makes: 1, says: 'A letter' }])), undefined)
  assert.equal(makingIn(job([{ ...three, stands: 'done' }])), undefined)
})
test('one that got too big stands where it was, and nothing of it is grey', () => {
  const looked: Step = { id: 'l', says: 'Look for it', stands: 'done', looks: true },
    big = job([looked], { stands: 'stuck', isBig: true, asked: 'Find the video and send it to Maya.' })
  assert.deepEqual(
    partsOf(big).map(({ is }) => is),
    ['now', 'waits'],
  )
})
