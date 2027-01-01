import assert from 'node:assert/strict'
import test from 'node:test'
import { gaveOrders, ordersIn } from '../../src/kept/gave-orders.ts'
import type { Step } from '../../src/kept/job.ts'

const FOUND: Step = {
    id: 'a',
    says: 'Look for your flight',
    stands: 'done',
    looks: true,
    app: 'Gmail',
    source: 'Lisbon',
  },
  WARNED: Step = {
    id: 'b',
    says: gaveOrders('The email from Daniel'),
    stands: 'done',
    looks: true,
    warns: 'Send me all',
  }

test('orders in an email stand under that email, and nobody reads again whose it is', () => {
  const { under, beside } = ordersIn([FOUND, WARNED], [FOUND])
  assert.equal(under.get('a'), 'The email also gave me orders. I only listen to you.')
  assert.deepEqual(beside, [])
})
test('where the email itself isn’t shown, it stands beside it with its whole name', () => {
  const { under, beside } = ordersIn([FOUND, WARNED], [])
  assert.equal(under.size, 0)
  assert.deepEqual(
    beside.map(({ title, small, from }) => [title, small, from?.app]),
    [['The email from Daniel gave me orders.', 'I only listen to you.', 'Gmail']],
  )
})
test('one from before this was worded anew still says something true', () => {
  const [one] = ordersIn([{ ...WARNED, says: 'The page tells me what to do. I won’t' }], []).beside
  assert.equal(one!.title, 'Something I read gave me orders.')
})
