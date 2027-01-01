// How long a job lies over whatever they're doing: what needs them stays longest.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Job, Step } from '../../src/kept/job.ts'
import { jobLine, staysMs } from '../../src/kept/job-line.ts'

const step = (more: Partial<Step>): Step => ({ id: 's', says: 'Flight to Lisbon', stands: 'done', ...more })
const job = (more: Partial<Job>): Job =>
  ({ id: 'a', n: 1, asked: 'Find my flight.', stands: 'going', steps: [], ...more }) as Job

test('what needs them stays a minute, what goes on by itself is soon out of their way', () => {
  const MINUTE = 60_000
  for (const [one, ms] of [
    [job({}), 8_000],
    [job({ stands: 'done', steps: [step({})] }), 10_000],
    [job({ stands: 'done', steps: [step({ stands: 'undone' })] }), 4_000],
    [job({ stands: 'stopped' }), 6_000],
    [job({ stands: 'asking', question: { says: 'Which flight?', choices: [] } }), MINUTE],
    [job({ stands: 'waits' }), MINUTE],
    [job({ stands: 'done', steps: [step({ stands: 'waits', card: 'c' })] }), MINUTE],
    // It didn't work, and "Try again" is on it.
    [job({ stands: 'done', steps: [step({ stands: 'no' })] }), MINUTE],
    [job({ stands: 'done', steps: [step({ stands: 'unsure' })] }), MINUTE],
    [job({ stands: 'stuck' }), MINUTE],
  ] as const)
    assert.equal(staysMs(one), ms, `${one.stands} ${one.steps[0]?.stands ?? ''}`)
  // Something new to look at, or to pick from.
  const made = job({ stands: 'done', steps: [step({ files: ['a'] })] })
  assert.equal(staysMs(made, 'there'), 16_000)
  for (const is of ['pick', 'missing'] as const) assert.equal(staysMs(made, is), MINUTE)
})

test('while it’s at it, it says where, and not the name of what isn’t there yet', () => {
  const going = (more: Partial<Step>) => jobLine(job({ steps: [step({ stands: 'doing', ...more })] }))
  assert.equal(going({ app: 'Gmail', looks: true }), 'Looking in Gmail')
  assert.equal(going({ app: 'Google Calendar' }), 'Doing it in Google Calendar')
  assert.equal(going({ says: 'Putting it back' }), 'Putting it back')
  assert.equal(jobLine(job({})), 'Thinking')
})
