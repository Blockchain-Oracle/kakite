// Rule 63, for what goes on beside: it comes back by itself, once, and never what they put away.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { besideNow, liesBeside, NOTHING_BESIDE, type Beside, type Is } from '../../src/kept/beside.ts'

const all = (its: Record<string, Is>) => Object.entries(its).map(([id, is]) => ({ id, is }))
type Then = [its: Record<string, Is>, front?: string, isFree?: boolean]
/** One after the other, as it happens on the screen. The same thing twice changes nothing. */
const goes = (...moments: Then[]) =>
  moments.reduce<Beside>((had, [its, front, isFree = front === undefined]) => {
    const now = besideNow(had, all(its), { front, isFree })
    assert.deepEqual(besideNow(now, all(its), { front, isFree }), now)
    return now
  }, NOTHING_BESIDE)
const lies = (its: Record<string, Is>, now: Beside) => liesBeside(all(its), now).map(({ id }) => id)

test('It steps aside, gets ready, and comes back once', () => {
  const ready = goes([{ card: 'going' }, 'card'], [{ card: 'going' }], [{ card: 'over' }])
  assert.deepEqual(ready.news, ['card'])
  assert.deepEqual(lies({ card: 'over' }, ready), ['card'])
  const seen = goes([{ card: 'going' }], [{ card: 'over' }], [{ card: 'over' }, 'card'], [{ card: 'over' }])
  assert.deepEqual(seen.news, [])
  assert.deepEqual(lies({ card: 'over' }, seen), [])
})
test('What ended in front of them is no news', () => {
  assert.deepEqual(goes([{ card: 'going' }, 'card'], [{ card: 'over' }, 'card'], [{ card: 'over' }]).news, [])
})
test('A question makes room for what they sign next, and comes back after it', () => {
  const its = { flight: 'needs them' } as const
  const asks = goes([{ flight: 'going' }, 'flight'], [its, 'flight'], [its, undefined, false])
  assert.deepEqual(asks.news, ['flight'])
  assert.deepEqual(besideNow(asks, all(its), { front: undefined, isFree: true }).news, ['flight'])
})
test('They put the question away: it lies there, and only comes when they press it', () => {
  const its = { flight: 'needs them' } as const
  const put = goes([its, 'flight'], [its])
  assert.deepEqual(put.news, [])
  assert.deepEqual(lies(its, put), ['flight'])
})
test('What didn’t work comes back when it made room, and lies in Library once they put it away', () => {
  const its = { flight: 'wrong' } as const
  assert.deepEqual(goes([its, 'flight'], [its, undefined, false]).news, ['flight'])
  assert.deepEqual(lies(its, goes([its, 'flight'], [its])), [])
})
test('Stopped by them, or it goes on tomorrow: nothing comes', () => {
  assert.deepEqual(goes([{ card: 'going' }], [{ card: 'quiet' }]).news, [])
  assert.deepEqual(lies({ card: 'quiet' }, goes([{ card: 'going' }], [{ card: 'quiet' }])), [])
})
test('They try it again from Library: it isn’t news any more', () => {
  assert.deepEqual(goes([{ card: 'going' }], [{ card: 'wrong' }], [{ card: 'going' }]).news, [])
})
test('What waits for them stands before what still goes on', () => {
  const its = { a: 'going', b: 'needs them', c: 'going', d: 'over' } as const
  assert.deepEqual(lies(its, { going: ['a', 'c'], news: ['d'], comes: [] }), ['b', 'd', 'a', 'c'])
})
test('On Home it lies there in sight: it comes onto the paper only when that was empty as it got ready', () => {
  const going = { card: 'going' } as const,
    over = { card: 'over' } as const,
    ends = (isFree: boolean) =>
      besideNow(besideNow(NOTHING_BESIDE, all(going), { isFree, isInSight: true }), all(over), {
        isFree,
        isInSight: true,
      })
  assert.deepEqual(ends(true).comes, ['card'])
  assert.deepEqual(ends(false).comes, [])
  const later = besideNow(ends(false), all(over), { isFree: true, isInSight: true })
  assert.deepEqual(later.news, ['card'])
  assert.deepEqual(later.comes, [])
})
