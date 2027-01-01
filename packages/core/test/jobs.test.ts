import assert from 'node:assert/strict'
import { test } from 'node:test'
import { becameOf, failedIn, originOf, placesIn, saysFrom, sourcesIn, undoTargets, type Step } from '../src/kept/job.ts'

const step = (says: string, stands: Step['stands'], more: Partial<Step> = {}): Step => ({
  id: `${says} ${stands}`,
  says,
  stands,
  ...more,
})

test('a name in ordinary text never acquires an app logo, and the signed sources keep their order', () => {
  const mail = { app: 'Gmail', logo: 'gmail', says: 'Inbox' }
  const from = {
    links: [{ says: 'gmail.com', to: 'https://gmail.com' }],
    looked: [mail, { ...mail, says: 'Sent' }, { says: 'Notes about Gmail' }],
  }
  assert.deepEqual(placesIn(from), ['gmail.com', 'your Gmail', 'notes about Gmail'])
  assert.deepEqual(
    sourcesIn(from).map((source) => source.logo),
    [undefined, 'gmail', undefined],
  )
  assert.deepEqual(sourcesIn({ ...from, looked: [mail, { says: 'Your Gmail' }] })[1], { words: 'your Gmail' })
})

test('something that went well never hides something that didn’t', () => {
  const letter = step('Email to Maya', 'no', { card: 'a' }),
    dinner = step('Dinner on Saturday', 'done', { card: 'b' })
  assert.equal(becameOf({ steps: [letter, dinner] }), '1 of 2 didn’t work')
  assert.equal(becameOf({ steps: [dinner, letter] }), '1 of 2 didn’t work')
  assert.equal(
    becameOf({ steps: [letter, step('Slack to Sam', 'unsure', { card: 'c' }), dinner] }),
    '1 of 3 didn’t work. I’m not sure about 1 of 3',
  )
  assert.equal(becameOf({ steps: [letter] }), 'It didn’t work')
  assert.equal(becameOf({ steps: [dinner, step('Milk', 'done')] }), 'Both are done')
})

test('only a completed change in the same account can resolve a failed change', () => {
  const account = { app: 'Calendar', at: 'work' },
    failed = step('Move meeting', 'no', account)
  for (const later of [
    step(failed.says, 'done', { ...account, at: 'home' }),
    step(failed.says, 'done', { ...account, looks: true }),
    step(failed.says, 'unsure', account),
    step(failed.says, 'waits', account),
  ])
    assert.deepEqual(failedIn({ steps: [failed, later] }), [failed])
  assert.deepEqual(failedIn({ steps: [failed, step(failed.says, 'done', account)] }), [failed])
  assert.deepEqual(failedIn({ steps: [failed, step(failed.says, 'done', { ...account, retries: [failed.id] })] }), [])
  assert.equal(becameOf({ steps: [step(failed.says, 'waits', account)] }), 'Still waiting')
})

test('tried again and there, thrown away, or only looked at: nothing went wrong', () => {
  assert.deepEqual(failedIn({ steps: [step('Add milk', 'no'), step('Add milk.', 'done')] }), [])
  assert.equal(failedIn({ steps: [step('Add milk', 'no'), step('Add bread', 'done')] }).length, 1)
  assert.equal(failedIn({ steps: [step('Your calendar', 'no', { looks: true })] }).length, 0)
  assert.equal(becameOf({ steps: [step('Email to Maya', 'no', { card: 'a', dropped: true })] }), 'You threw it away')
  assert.equal(becameOf({ steps: [step('Your calendar', 'done', { looks: true })] }), undefined)
})

test('an unqualified Undo can only refer to changes in the newest question', () => {
  const one = step('Move meeting', 'done', { canUndo: true, at: 'home' })
  const two = { ...one, id: 'another', at: 'work' }
  assert.deepEqual(undoTargets({ steps: [one, step('Calendar', 'done', { looks: true })], since: 1 }), [])
  assert.deepEqual(undoTargets({ steps: [one, two], since: 1 }), [two])
  assert.deepEqual(undoTargets({ steps: [one, two] }), [one, two])
})

test('signed sources and identical choices keep account labels distinct', () => {
  const work = { says: 'Inbox', app: 'Gmail', account: 'Work', logo: 'gmail' }
  const home = { ...work, account: 'Home' },
    looked = [work, home]
  const from = { links: [], looked }
  assert.deepEqual(placesIn(from), ['your Gmail (Work)', 'your Gmail (Home)'])
  assert.equal(saysFrom(from), 'I looked at your Gmail (Work) and your Gmail (Home).')
  const row = { what: 'Dinner', ...home }
  assert.equal(originOf(row, looked), home)
  assert.equal(originOf(row, [work]), undefined)
  assert.equal(originOf({ what: 'Dinner', app: 'Gmail' }, looked), undefined)
})
