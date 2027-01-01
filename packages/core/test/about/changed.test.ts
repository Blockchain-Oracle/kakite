import assert from 'node:assert/strict'
import { test } from 'node:test'
import { whatChanged } from '../../src/about/changed.ts'

const said = (old: string, now: string) =>
  whatChanged(old, now).map(({ words, is }) => `${{ same: '', gone: '-', new: '+' }[is]}${words.trim()}`)

test('what stayed stands once, what went comes before what is there instead', () => {
  assert.deepEqual(said('I might need one more day for it.', 'I need two more days for it.'), [
    'I',
    '-might need one more day',
    '+need two more days',
    'for it.',
  ])
})

test('only something new, or only something gone', () => {
  assert.deepEqual(said('I need one more day.', 'Sorry, I need one more day.'), ['+Sorry,', 'I need one more day.'])
  assert.deepEqual(said('Well, I need one more day.', 'I need one more day.'), ['-Well,', 'I need one more day.'])
})

test('two words that stayed in between keep two changes apart', () => {
  assert.deepEqual(said('Hello Daniel and Maya, see you soon.', 'Hi Daniel and Maya, see you on Friday.'), [
    '-Hello',
    '+Hi',
    'Daniel and Maya, see you',
    '-soon.',
    '+on Friday.',
  ])
})

test('the same words in other letters or lines are put together as they were', () => {
  const now = 'Good morning!\n\nI need one more day.'
  assert.equal(
    whatChanged('Good morning! I need one more day.', now)
      .filter(({ is }) => is !== 'gone')
      .map(({ words }) => words)
      .join(''),
    now,
  )
})

test('with hardly a word in common one stands under the other', () => {
  assert.deepEqual(said('I am late.', 'The bus broke down.'), ['-I am late.', '+The bus broke down.'])
})
