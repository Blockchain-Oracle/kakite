import assert from 'node:assert/strict'
import { test } from 'node:test'
import { factsMoved, partsOf } from './parts.ts'

const marked = (parts: { text: string; isChanged: boolean }[]) => parts.map(({ text, isChanged }) => (isChanged ? `[${text}]` : text)).join('')

test('only the words that changed are marked, each phrase once', () => {
  const { before, after, isAllNew } = partsOf('I can come on Thursday at three, if that is okay.', 'I can come on Friday at three.')
  assert.equal(marked(before), 'I can come on [Thursday] at three, [if that is okay.]')
  assert.equal(marked(after), 'I can come on [Friday] at three.')
  assert.equal(isAllNew, false)
})

test('nothing is lost from either text, line breaks included', () => {
  const [from, to] = ['Hi Sam,\n\nI am writing to let you know that I can’t come.\n\nAda', 'Hi Sam,\n\nSorry, I can’t come.\n\nAda']
  const { before, after } = partsOf(from, to)
  assert.equal(before.map(({ text }) => text).join(''), from)
  assert.equal(after.map(({ text }) => text).join(''), to)
  assert.equal(marked(after), 'Hi Sam,\n\n[Sorry,] I can’t come.\n\nAda')
})

test('a comma, a capital or a curly quote is not a change', () => {
  assert.deepEqual(partsOf("Yes, I can't.", 'yes I can’t').after.some(({ isChanged }) => isChanged), false)
})

test('a text that is nearly all new says so', () => {
  assert.equal(partsOf('Pursuant to our agreement, kindly remit payment.', 'Please pay us now, as we agreed.').isAllNew, true)
  assert.equal(partsOf('', '').isAllNew, false)
})

test('a day they asked for by name is not news, and a "not" that came or went always is', () => {
  const from = 'I can come on Thursday at 3.'
  assert.deepEqual(factsMoved(from, 'I can come on Friday at 3.', 'Say Friday, not Thursday.'), { lost: [], added: [] })
  assert.deepEqual(factsMoved(from, 'I can’t come on Friday at 3.', 'Say Friday, not Thursday.'), { lost: [], added: ['not'] })
  assert.deepEqual(factsMoved(from, 'I can come on Thursday.'), { lost: ['3'], added: [] })
})
