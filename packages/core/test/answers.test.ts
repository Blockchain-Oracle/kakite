import assert from 'node:assert/strict'
import { test } from 'node:test'
import { askedBy, pressedBy } from '../src/sentence/pressed-by.ts'

const call = { buttons: ['Yes', 'Not now'], isAsked: true },
  never = { buttons: ['Never in Discord', 'Never offer anything'], isAsked: false }

test('a yes and a no are for what they were asked', () => {
  for (const yes of ['Yes.', 'yes please', 'OK', 'Sure!']) assert.equal(pressedBy(yes, call), 0)
  for (const no of ['No.', 'Not now', 'no thanks', 'Later']) assert.equal(pressedBy(no, call), 1)
})
test('a yes is a message when nothing was asked', () => {
  assert.equal(pressedBy('Yes', { buttons: ['Undo'], isAsked: false }), undefined)
  assert.equal(pressedBy('No', { buttons: ['Not now'], isAsked: false }), undefined)
  assert.equal(pressedBy('Not now', { buttons: ['Not now'], isAsked: false }), 0)
})
test('the first words of a button are enough, when only one begins like that', () => {
  assert.equal(pressedBy('Never', { buttons: ['Never in Zoom'], isAsked: false }), 0)
  assert.equal(pressedBy('Never', never), undefined)
  assert.equal(pressedBy('Never offer anything', never), 1)
  assert.equal(pressedBy('Go on', { buttons: ['Go on offering'], isAsked: false }), 0)
})
test('a sentence of their own is never taken for a button', () => {
  for (const own of ['Yes, I can come tomorrow', 'What did I miss?', 'Not now, I am eating', ''])
    assert.equal(pressedBy(own, call), undefined)
})
test('no is not guessed when there are more than two', () =>
  assert.equal(pressedBy('No', { buttons: ['Safari', 'Music', 'Both'], isAsked: true }), undefined))

test('which of them is meant, in any words only one of them has', () => {
  const seven = {
    buttons: ['Saturday at 7 in the morning', 'Saturday at 7 in the evening'],
    isAsked: askedBy('Which one?'),
  }
  for (const evening of [
    'In the evening.',
    'Evening',
    'Seven in the evening',
    'The evening one.',
    'The second one.',
    '2',
  ])
    assert.equal(pressedBy(evening, seven), 1, evening)
  for (const other of ['No, in the evening.', 'No, the second one.']) assert.equal(pressedBy(other, seven), 1, other)
  for (const none of ['No.', 'No, not in the evening.', 'Not the second one'])
    assert.equal(pressedBy(none, seven), undefined, none)
  // Both of them are at seven, a yes says nothing here, and the last one is about something else.
  for (const unsure of ['Seven.', 'Saturday', 'Yes', 'No', 'The third one', 'Sunday evening'])
    assert.equal(pressedBy(unsure, seven), undefined, unsure)
  const two = { buttons: ['Tomorrow at 2 in the morning', 'Tomorrow at 2 in the afternoon'], isAsked: 'which' as const }
  assert.equal(pressedBy('Two', two), undefined)
  assert.equal(askedBy('Friday or Monday?'), 'which')
  assert.equal(askedBy('Sign it to them?'), true)
  assert.equal(askedBy('Discord is open'), false)
})
