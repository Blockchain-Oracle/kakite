import assert from 'node:assert/strict'
import { test } from 'node:test'
import { penFor } from '../src/asking/held.ts'

test('the pen goes through your own words only when they’re to be changed', () => {
  for (const asked of ['Make it shorter.', 'Kinder.', 'Please make that warmer', 'In Spanish'])
    assert.equal(penFor(asked, true), 'changes', asked)
  assert.equal(penFor('Is this too long?', true), 'reads')
})
test('words that can only be read are never struck through', () => {
  for (const asked of ['Make it shorter.', 'What does this mean?', 'Yes, that’s fine.'])
    assert.equal(penFor(asked, false), 'reads', asked)
})
