import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cardHere } from '../src/cards/here.ts'

const at = { device: 'this-mac', asked: ['Mom'] }

test('30: a button in an app in front of them says what it does, and only a letter says “Send”', () => {
  const letter = cardHere({ id: 'a', app: 'WhatsApp', to: 'Mom', words: 'On my way.', button: 'Send' }, at)
  assert.deepEqual([letter.does, letter.words, letter.place!.logo], ['Send', 'On my way.', 'whatsapp'])
  assert.deepEqual(letter.place!.asked, ['Mom'])
  assert.equal(cardHere({ id: 'b', app: 'Shop', button: 'Book it' }, at).does, 'Press it')
  assert.equal(cardHere({ id: 'b', app: 'Shop', button: 'Book it' }, at).place!.logo, undefined)
})
test('30: what it takes away can’t come back, and the card knows that', () => {
  const gone = cardHere({ id: 'c', app: 'WhatsApp', button: 'Delete for everyone' }, at)
  assert.deepEqual(
    [gone.does, gone.words, gone.place!.kind, gone.place!.fixed],
    ['Delete', 'Press “Delete for everyone”', 'gone', true],
  )
  // Words of theirs go out, whatever else the button is called.
  assert.equal(cardHere({ id: 'd', app: 'Mail', words: 'Hi', button: 'Send and delete' }, at).does, 'Send')
})
