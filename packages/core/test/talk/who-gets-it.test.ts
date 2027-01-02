// Rule 78: what you sign goes to the people. Your key makes one question only for Kakite, and then it's theirs again.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ALOUD,
  getsAfter,
  labelOf,
  nextGoes,
  NOBODY_YET,
  ONLY_KAKITE,
  PEOPLE_GET_IT,
  type Gets,
  type Happens,
} from '../../src/talk/who-gets-it.ts'

const KEY: Happens = { is: 'key', isOff: false, isBusy: false }
const after = (...all: Happens[]) => all.reduce<Gets>(getsAfter, PEOPLE_GET_IT)

test('78: nobody pressed anything, so the people get it', () => {
  assert.equal(after().to, 'people')
  assert.equal(after({ is: 'hands up' }, { is: 'read', words: 'I’ll be there.' }).to, 'people')
})
test('78: your key, one question, its answer, and then it’s theirs again', () => {
  assert.deepEqual(after(KEY), { to: 'kakite', at: 'waits', wasOff: false })
  assert.equal(after(KEY, { is: 'hands up' }).to, 'kakite')
  const answered = after(KEY, { is: 'hands up' }, { is: 'asks', words: 'What time is it?' }, { is: 'answered' })
  // What you asked stays over the answer, so you see what it understood.
  assert.deepEqual(answered, { to: 'people', after: { wasOff: false, words: 'What time is it?' } })
  assert.deepEqual(getsAfter(answered, { is: 'goes on' }), PEOPLE_GET_IT)
})
test('78: your camera is off, and the key still means only Kakite. Afterwards it’s known that it was off', () => {
  const asked = after({ ...KEY, isOff: true }, { is: 'hands up' }, { is: 'answered' })
  assert.deepEqual(asked, { to: 'people', after: { wasOff: true } })
})
test('78: “Answer” is for the people, and your key still makes it only for Kakite', () => {
  const answers = after({ is: 'answer' })
  assert.deepEqual(answers, { to: 'people', waits: true })
  assert.deepEqual(getsAfter(answers, { is: 'goes on' }), answers)
  assert.deepEqual(getsAfter(answers, { is: 'hands up' }), PEOPLE_GET_IT)
  assert.deepEqual(getsAfter(answers, { is: 'not now' }), PEOPLE_GET_IT)
  assert.deepEqual(getsAfter(answers, KEY), { to: 'kakite', at: 'waits', wasOff: true })
})
test('78: once more is “not now”', () => {
  assert.deepEqual(after(KEY, KEY), PEOPLE_GET_IT)
  assert.deepEqual(after(KEY, { is: 'types' }, { is: 'not now' }), PEOPLE_GET_IT)
})
test('78: it never changes while your hands are up', () => {
  const asks = after(KEY, { is: 'hands up' })
  for (const it of [KEY, { is: 'not now' }, { is: 'goes on' }, { is: 'types' }] as const)
    assert.deepEqual(getsAfter(asks, it), asks, it.is)
})
test('78: your hands said nothing. It’s still only Kakite who waits for them', () => {
  assert.deepEqual(after(KEY, { is: 'hands up' }, { is: 'nothing' }), { to: 'kakite', at: 'waits', wasOff: false })
  assert.deepEqual(after({ ...KEY, isBusy: true }, { is: 'nothing' }), PEOPLE_GET_IT)
})
test('78: somebody talks while it waits for your question. It stays for Kakite', () => {
  assert.equal(after(KEY, { is: 'goes on' }).to, 'kakite')
})
test('78: the key while your hands are up: nobody gets it before you’ve said who', () => {
  const unsure = after({ ...KEY, isBusy: true }, { is: 'read', words: 'What do I have tomorrow?' })
  assert.deepEqual(unsure, { to: 'nobody', wasOff: false, words: 'What do I have tomorrow?' })
  for (const it of [KEY, { is: 'hands up' }, { is: 'goes on' }, { is: 'answered' }] as const)
    assert.equal(getsAfter(unsure, it).to, 'nobody', it.is)
  assert.deepEqual(getsAfter(unsure, { is: 'theirs' }), PEOPLE_GET_IT)
  // What you asked goes on standing there until the answer does.
  assert.deepEqual(getsAfter(unsure, { is: 'only me' }), {
    to: 'kakite',
    at: 'asks',
    words: 'What do I have tomorrow?',
    wasOff: false,
  })
})
test('the label always says who gets it', () => {
  for (const [gets, names, many, says] of [
    [PEOPLE_GET_IT, [], 1, ALOUD],
    [PEOPLE_GET_IT, [], 3, 'To everybody'],
    [PEOPLE_GET_IT, ['Daniel'], 1, 'To Daniel'],
    [PEOPLE_GET_IT, ['Daniel'], 2, 'To everybody'],
    [PEOPLE_GET_IT, ['Daniel', 'Maya'], 2, 'To everybody'],
    [after(KEY), ['Daniel'], 1, ONLY_KAKITE],
    [after({ ...KEY, isBusy: true }), ['Daniel'], 1, NOBODY_YET],
  ] as const)
    assert.equal(labelOf(gets, names, many), says)
  assert.equal(labelOf(PEOPLE_GET_IT, ['Daniel'], 1, true), 'To Daniel again')
  assert.equal(labelOf(PEOPLE_GET_IT, [], 1, true), 'Out loud again')
  assert.equal(labelOf(after(KEY), ['Daniel'], 1, true), ONLY_KAKITE)
  assert.equal(nextGoes(['Daniel'], 1), 'What you sign next goes to Daniel.')
  assert.equal(nextGoes([], 1), 'What you sign next is said out loud.')
})
