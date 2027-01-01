// Somebody was added since the yes. The names are as the apps really hand them over: twice, with the address, with a button to take them out.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getsItToo, joinedIn } from '../../src/deeds/joined.ts'

test('a name that came into Cc is somebody who gets it too', () => {
  assert.deepEqual(joinedIn([{ box: 'CC recipients', words: ['Maya Ade', 'Remove Maya Ade'] }]), ['Maya Ade'])
  assert.deepEqual(joinedIn([{ box: 'Cc:', words: ['Maya', 'Maya Ade', 'maya@example.com'] }]), ['Maya Ade'])
  assert.deepEqual(joinedIn([{ box: 'Add guests', words: ['maya@example.com'] }]), ['maya@example.com'])
  assert.deepEqual(joinedIn([{ box: 'Bcc', words: ['Maya', 'Sam', 'Maya'] }]), ['Maya', 'Sam'])
})
test('anything else that came is no person, and then nobody is named', () => {
  assert.deepEqual(joinedIn([]), [])
  assert.deepEqual(joinedIn([{ box: 'Subject', words: ['Maya'] }]), [])
  assert.deepEqual(joinedIn([{ box: 'To', words: ['Remove', '•'] }]), [])
  // Two things changed. Naming only one of them would sound as if it was all.
  assert.deepEqual(
    joinedIn([
      { box: 'Cc', words: ['Maya'] },
      { box: 'Subject', words: ['Tonight'] },
    ]),
    [],
  )
})
test('how it’s said', () => {
  assert.equal(getsItToo(['Maya']), 'Maya gets it too now.')
  assert.equal(getsItToo(['Maya', 'Sam']), 'Maya and Sam get it too now.')
})
