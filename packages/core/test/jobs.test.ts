import assert from 'node:assert/strict'
import { test } from 'node:test'
import { becameOf, failedIn, type Step } from '../src/jobs.ts'

const step = (says: string, stands: Step['stands'], more: Partial<Step> = {}): Step => ({ id: `${says} ${stands}`, says, stands, ...more })

test('something that went well never hides something that didn’t', () => {
  const letter = step('Email to Maya', 'no', { card: 'a' }), dinner = step('Dinner on Saturday', 'done', { card: 'b' })
  assert.equal(becameOf({ steps: [letter, dinner] }), '1 of 2 didn’t work')
  assert.equal(becameOf({ steps: [dinner, letter] }), '1 of 2 didn’t work')
  assert.equal(becameOf({ steps: [letter, step('Slack to Sam', 'unsure', { card: 'c' }), dinner] }), '1 of 3 didn’t work. I’m not sure about 1 of 3')
  assert.equal(becameOf({ steps: [letter] }), 'It didn’t work')
  assert.equal(becameOf({ steps: [dinner, step('Milk', 'done')] }), 'Both are done')
})

test('tried again and there, thrown away, or only looked at: nothing went wrong', () => {
  assert.deepEqual(failedIn({ steps: [step('Add milk', 'no'), step('Add milk.', 'done')] }), [])
  assert.equal(failedIn({ steps: [step('Add milk', 'no'), step('Add bread', 'done')] }).length, 1)
  assert.equal(failedIn({ steps: [step('Your calendar', 'no', { looks: true })] }).length, 0)
  assert.equal(becameOf({ steps: [step('Email to Maya', 'no', { card: 'a', dropped: true })] }), 'You threw it away')
  assert.equal(becameOf({ steps: [step('Your calendar', 'done', { looks: true })] }), undefined)
})
