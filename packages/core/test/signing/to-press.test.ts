import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Fault } from '../../src/faults.ts'
import { isAtIt } from '../../src/signing/signer-now.ts'
import { allOfIt, lastsFor, toPress } from '../../src/signing/to-press.ts'

const now = { phase: 'signing', at: 0, slower: false } as const,
  letter = 'We write further to our annual review of charges. '.repeat(16),
  usual = { now, isShort: false, of: 'Hello.', isBig: false },
  says = (its: Partial<Parameters<typeof toPress>[0]>) => toPress({ ...usual, ...its }).map((one) => one.says),
  main = (its: Partial<Parameters<typeof toPress>[0]>) => toPress({ ...usual, ...its }).find((one) => one.isMain)?.says

test('while they sign there is only Stop', () => {
  assert.deepEqual(says({}), ['Stop'])
  assert.deepEqual(says({ now: { ...now, phase: 'coming' } }), ['Stop'])
  assert.equal(main({}), undefined)
})
test('and all of it, when it is the short version', () => {
  assert.deepEqual(says({ isShort: true, of: letter }), ['Stop', 'All of it · 1 min'])
  assert.equal(main({ isShort: true, of: letter }), 'All of it · 1 min')
})
test('stopped, one press brings them back', () => {
  const held = { ...now, phase: 'waiting' } as const
  assert.deepEqual(says({ now: held }), ['Go on', 'Slower', 'Bigger'])
  assert.deepEqual(says({ now: { ...held, at: 2 } }), ['Go on', 'Again', 'Slower', 'Bigger'])
  assert.equal(main({ now: held, isShort: true, of: letter }), 'Go on')
  assert.deepEqual(says({ now: { ...held, at: 2 }, isShort: true, of: letter }), [
    'Go on',
    'All of it · 1 min',
    'Slower',
    'Bigger',
  ])
})
test('when they have gone, the same three words', () => {
  const done = { ...now, phase: 'done' } as const
  assert.deepEqual(says({ now: done }), ['Again', 'Slower', 'Bigger'])
  assert.deepEqual(says({ now: { ...done, slower: true }, isBig: true }), ['Again', 'Faster', 'Smaller'])
  assert.equal(main({ now: done, isShort: true, of: letter }), 'All of it · 1 min')
})
test('nobody can come: then there is nothing of theirs to press', () =>
  assert.deepEqual(says({ now: { ...now, phase: 'words' } }), []))
test('how long all of it takes', () => {
  assert.equal(lastsFor(61), '1 min')
  assert.equal(lastsFor(130), '2 min')
  assert.equal(lastsFor(33), '35 sec')
  assert.equal(allOfIt('Hello.'), 'All of it · 5 sec')
})
test('nobody has room right now: they come by themselves, and until then there is a way out', () => {
  const full = { ...now, phase: 'words', fault: new Fault('places-taken') } as const
  assert.deepEqual(says({ now: full }), ['Stop'])
  // So the words stay marked, and everything else stays out of the way.
  assert.equal(isAtIt(full), true)
  assert.equal(isAtIt({ phase: 'words', fault: new Fault('sign-speak-down') }), false)
  for (const phase of ['coming', 'signing'] as const) assert.equal(isAtIt({ phase }), true)
  for (const phase of ['waiting', 'done', 'words'] as const) assert.equal(isAtIt({ phase }), false)
})
