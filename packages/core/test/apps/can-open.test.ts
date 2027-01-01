// "I can open Uber" is a button, with Uber's own page behind it.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { canOpen } from '../../src/apps/can-open.ts'

test('what it offers to open can be pressed', () => {
  const TAXI = 'I can’t order a taxi. I can open Uber.'
  assert.deepEqual(canOpen(TAXI), { name: 'Uber' })
  assert.deepEqual(canOpen(TAXI, ['https://news.example/uber', 'https://m.uber.com/looking']), {
    name: 'Uber',
    page: 'https://m.uber.com/looking',
  })
  // Somebody else's page that only has the name in it isn't Uber's.
  assert.deepEqual(canOpen(TAXI, ['https://uber-deals.example/', 'http://uber.com']), { name: 'Uber' })
  assert.match(canOpen('I can’t do that. I can open Google Docs for you.')!.name, /^Google Docs$/)
  for (const says of ['I can open it.', 'Tell them I can open Uber later', 'I can’t open Uber.', '', undefined])
    assert.equal(canOpen(says), undefined, says)
})
