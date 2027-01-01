// "To whom?" The words in front of you get a name, without anybody thinking about it.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { toWhomIn } from '../src/sentence/to-whom.ts'

const PEOPLE = [
  { words: 'Dad', body: { name: 'Peter Weber' } },
  { words: 'Maya', body: {} },
]

test('a name they know is enough, and so is “to” and a name', () => {
  for (const [said, name] of [
    ['Dad.', 'Dad'],
    ['Peter Weber', 'Dad'],
    ['To Maya.', 'Maya'],
    ['To Daniel', 'Daniel'],
    ['For dad, please.', 'Dad'],
    ['to dad', 'Dad'],
  ] as const)
    assert.equal(toWhomIn(said, PEOPLE), name, said)
})

test('with “send it to”, whoever comes then is meant, and where too', () => {
  for (const [said, name] of [
    ['Send it to my sister.', 'my sister'],
    ['Please send this to Dad on WhatsApp.', 'Dad on WhatsApp'],
    ['This is for Maya', 'Maya'],
    ['It’s for Tola.', 'Tola'],
    ['Text it to Maya please', 'Maya'],
  ] as const)
    assert.equal(toWhomIn(said, PEOPLE), name, said)
})

test('a sentence of its own stays one, and a note to yourself is a note already', () => {
  for (const said of [
    'To be honest, I’m tired.',
    'To get there I need the bus.',
    'I’m on my way.',
    'Send it to everybody who was there on Saturday evening',
    'It’s for me.',
    'Daniel',
    '',
  ])
    assert.equal(toWhomIn(said, PEOPLE), undefined, said)
})
