// What stands beside the picture of something that was done.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { titleOf, underOf } from '../../src/kept/step-says.ts'

const NOW = new Date('2026-12-30T17:48:00')
test('the day is said once, and it’s the one that really went there', () => {
  const when = '2027-01-02T19:00:00'
  const names: [string, string][] = [
    ['Dinner with Daniel, Saturday at 7', 'Dinner with Daniel'],
    ['Flight to Lisbon, Monday, 9:40', 'Flight to Lisbon'],
    ['Dinner on Saturday', 'Dinner'],
    ['Milk, eggs and bread', 'Milk, eggs and bread'],
    ['Tomorrow', 'Tomorrow'],
  ]
  for (const [says, title] of names) assert.equal(titleOf({ says, when }), title)
  // Without a day of its own what it's called stays whole.
  assert.equal(titleOf({ says: 'Dinner, Saturday at 7' }), 'Dinner, Saturday at 7')
  assert.match(underOf({ stands: 'done', app: 'Google Calendar', when }, NOW)!, /^Saturday, /)
  assert.equal(underOf({ stands: 'done', when: '2026-12-31' }, NOW), 'Tomorrow')
  assert.match(underOf({ stands: 'done', when: '2027-01-16' }, NOW)!, /Saturday.*16|16.*January|January.*16/)
})
test('it never says that something is there when it isn’t, or nobody knows', () => {
  assert.equal(
    underOf({ stands: 'no', app: 'Google Calendar', when: '2027-01-02' }, NOW),
    'Google Calendar didn’t do it',
  )
  assert.equal(underOf({ stands: 'unsure', app: 'Slack' }, NOW), 'I’m not sure it worked. Please look')
  assert.equal(underOf({ stands: 'no', dropped: true }, NOW), 'You threw it away')
  assert.equal(underOf({ stands: 'done', app: 'Slack', account: 'Work' }, NOW), 'In Slack · Work')
  assert.equal(underOf({ stands: 'done' }, NOW), undefined)
})
