import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkForm } from './form.ts'

const now = '2026-12-26T15:40'
const address = { id: 'a', text: 'Your address is 14 Palm Street, Leeds.' }
const email = { id: 'e', text: 'Your email is ada@example.org' }

test('a day in the shape the form wants is the day they signed', () => {
  const signed = 'I can start April 5'
  assert.deepEqual(checkForm([{ label: 'Start date (DD/MM/YYYY)', text: '05/04/2027' }], { signed, now }), { lost: [], boxes: [{ added: [], recalled: undefined }] })
  assert.notDeepEqual(checkForm([{ label: 'Start date (MM/DD/YYYY)', text: '05/04/2027' }], { signed, now }).boxes[0]?.added, [])
})

test('Monday is the coming one, and no other', () => {
  const signed = 'start Monday'
  assert.deepEqual(checkForm([{ label: 'Start date', text: '2026-12-28' }], { signed, now }).boxes[0]?.added, [])
  assert.notDeepEqual(checkForm([{ label: 'Start date', text: '2026-12-29' }], { signed, now }).boxes[0]?.added, [])
  assert.deepEqual(checkForm([{ label: 'Start date', text: '2026-12-28' }], { signed, now }).lost, [])
})

test('a year nobody said is only taken for a day that is coming', () => {
  assert.notDeepEqual(checkForm([{ label: 'Date of birth', text: '03/03/1998' }], { signed: 'born March 3', now }).boxes[0]?.added, [])
  assert.deepEqual(checkForm([{ label: 'Date of birth', text: '03/03/1998' }], { signed: 'born March 3 1998', now }).boxes[0]?.added, [])
})

test('a phone number keeps its digits, whatever the form puts between them', () => {
  const signed = 'my number 555 010 2030'
  assert.deepEqual(checkForm([{ label: 'Phone', text: '(555) 010-2030' }], { signed, now }), { lost: [], boxes: [{ added: [], recalled: undefined }] })
  assert.deepEqual(checkForm([{ label: 'Phone', text: '555-010-2030' }], { signed: 'five five five zero one zero two zero three zero', now }).boxes[0]?.added, [])
  assert.notDeepEqual(checkForm([{ label: 'Phone', text: '(555) 010-2031' }], { signed, now }).boxes[0]?.added, [])
})

test('what they kept is named, box by box', () => {
  const { boxes } = checkForm(
    [
      { label: 'Address', text: '14 Palm Street, Leeds' },
      { label: 'Email', text: 'ada@example.org' },
      { label: 'Why are you applying?', text: 'I love working with children.' },
    ],
    { signed: 'I love work with children', remembered: [address, email], now },
  )
  assert.deepEqual(boxes, [{ added: [], recalled: 'a' }, { added: [], recalled: 'e' }, { added: [], recalled: undefined }])
})

test('something signed that fits no box is said', () => {
  assert.deepEqual(checkForm([{ label: 'Name', text: 'Ada' }], { signed: 'Ada, come Friday 3 people', now }).lost, ['Friday', '3'])
  assert.deepEqual(checkForm([{ label: 'Allergies', text: 'Eggs' }], { signed: 'not eggs', now }).lost, ['not'])
})
