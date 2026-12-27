import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { WaitingLetter } from './contract.ts'
import { aloud, headlineOf } from './morning.ts'

const letter = (who: string, wants: string | null = null, id = who): WaitingLetter => ({ id, who, says: `${who} wrote about Friday.`, wants, at: 0 })
const dentist = { id: 'd', title: 'Dentist', day: '2026-12-28', time: '15:00', isOthers: false }

test('it counts people, and names who waits', () => {
  assert.equal(headlineOf([letter('Sam', 'Sam needs a yes or no.'), letter('Ada'), letter('Lee')], [], 'en'), 'Three people wrote. Only Sam needs an answer.')
  assert.equal(headlineOf([letter('Sam', 'x'), letter('Ada', 'y'), letter('Lee')], [], 'en'), 'Three people wrote. Sam and Ada need an answer.')
  assert.equal(headlineOf([letter('Sam', 'x'), letter('Ada', 'y')], [], 'en'), 'Two people wrote. Both need an answer.')
  assert.equal(headlineOf([letter('Sam'), letter('Ada')], [], 'en'), 'Two people wrote. Nobody needs an answer.')
  assert.equal(headlineOf([letter('Sam', 'x'), letter('Ada'), letter('Lee')], [], 'es'), 'Tres personas escribieron. Solo Sam espera respuesta.')
})

test('someone who wrote twice is one person', () => assert.equal(headlineOf([letter('Sam', null, '1'), letter('Sam', 'x', '2')], [], 'en'), 'Sam wrote and needs an answer.'))

test('without mail it is about the day, and without either there is no headline', () => {
  assert.equal(headlineOf(undefined, [dentist], 'en'), 'One thing on today.')
  assert.equal(headlineOf([], [dentist, dentist], 'en'), 'Two things on today.')
  assert.equal(headlineOf([], [], 'en'), undefined)
})

test('signed, it is whole sentences, and leaves out those nobody waits for', () =>
  assert.equal(
    aloud({ letters: [letter('Sam', 'Sam needs a yes or no.'), letter('Ada')], planned: [dentist], promises: [{ id: 'p', kind: 'promise', text: 'Send the drawings', who: [], said: 'you', at: 0, from: 't' }] }),
    'Two people wrote. Only Sam needs an answer. Sam wrote about Friday. Sam needs a yes or no. Today at 3 PM you have Dentist. You said you would do this: Send the drawings.',
  ))
