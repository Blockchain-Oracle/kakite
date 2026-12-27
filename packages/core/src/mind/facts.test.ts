import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkWritten, sideBySide } from './facts.ts'

const front = 'Sam: Hi! Can we move Thursday to Friday at 3?'
const signed = 'Friday fine, 3 no, 4 better.'

test('a signed "no" may be said another way, if both pieces are really there', () => {
  const written = 'Friday works for me. Could we do 4 instead of 3?'
  const saidAnotherWay = [{ signed: '3 no', written: 'instead of 3' }]
  const checked = checkWritten(written, { signed, front, saidAnotherWay })
  assert.deepEqual(checked, { lost: [], added: [], borrowed: [], recalled: [], check: ['instead of 3'] })
  // Nobody says where the "no" went, or what they say isn't true.
  assert.deepEqual(checkWritten(written, { signed, front }).lost, ['not'])
  assert.deepEqual(checkWritten(written, { signed, front, saidAnotherWay: [{ signed: '3 no', written: 'rather than 3' }] }).lost, ['not'])
  assert.deepEqual(checkWritten(written, { signed, front, saidAnotherWay: [{ signed: '4 better', written: 'instead of 3' }] }).lost, ['not'])
})

test('what was taken from the message is told apart from what was signed', () => {
  const checked = checkWritten('Yes, Friday at 3 works, Sam.', { signed: 'Yes good.', front })
  assert.deepEqual(checked.added, [])
  assert.deepEqual(checked.borrowed, ['Friday', '3', 'Sam'])
})

test('nothing may come from nowhere', () => {
  assert.deepEqual(checkWritten('Yes, Monday at 3 works.', { signed: 'Yes good.', front }).added, ['monday'])
  assert.deepEqual(checkWritten('Yes, I’ll tell Ada.', { signed: 'Yes good.', front }).check, ['Ada'])
  assert.deepEqual(checkWritten('Yes, I’ll tell Ada.', { signed: 'Yes good.', front, names: ['Ada'] }).check, [])
})

test('a "not" is never borrowed: it has to be signed', () => {
  const letter = 'Please don’t use the washing machine. Can you be there on Tuesday at 2?'
  assert.deepEqual(checkWritten('I can’t be there on Tuesday.', { signed: 'I will be there Tuesday.', front: letter }).added, ['not'])
})

test('what came out of the memory says which line it’s from', () => {
  const remembered = [
    { id: 'home', text: 'Your address is 14 Palm Street.' },
    { id: 'dentist', text: 'The dentist, Friday January 1, 15:00, 3 PM.' },
  ]
  const checked = checkWritten('It’s 14 Palm Street, Sam.', { signed: 'My address yes send.', front, remembered })
  assert.deepEqual(checked, { lost: [], added: [], borrowed: ['Sam'], recalled: [{ fact: '14', line: 'home' }, { fact: 'Palm', line: 'home' }, { fact: 'Street', line: 'home' }], check: [] })
  // What stands in front of them comes first.
  assert.deepEqual(checkWritten('Friday at 3 works.', { signed: 'Yes works.', front, remembered }).recalled, [])
  assert.deepEqual(checkWritten('It’s 16 Palm Street.', { signed: 'My address.', remembered }).added, ['16'])
})

test('words that stand together are shown together', () => {
  assert.deepEqual(sideBySide('It’s 14 Palm Street, Sam. See you Friday at 3.', ['14', 'Palm', 'Street', 'Sam', 'Friday', '3']), ['14 Palm Street', 'Sam', 'Friday', '3'])
  assert.deepEqual(sideBySide('Nothing here.', []), [])
})
