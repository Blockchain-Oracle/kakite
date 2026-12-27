import assert from 'node:assert/strict'
import { test } from 'node:test'
import { wordsIn } from './words.ts'

const PAGE = 'https://example.com/news/12'

test('a message is read as it was written, with the link inside it', () => {
  const words = `Can you fill this in by Friday? ${PAGE}`
  assert.deepEqual(wordsIn({ title: 'Form', text: words }), { words, isOnlyLink: false })
})

test('words picked on a page come without the quotes and the address Chrome puts round them', () => {
  assert.deepEqual(wordsIn({ title: 'News', text: `"The water is off on Tuesday."\n ${PAGE}#:~:text=water` }), { words: 'The water is off on Tuesday.', isOnlyLink: false })
})

test('a page is only a link, whichever way its name and address come', () => {
  for (const shared of [{ title: 'News', text: PAGE }, { title: 'News', url: PAGE }, { title: 'News', text: `News ${PAGE}` }, { text: PAGE }, { title: 'News', text: 'News', url: PAGE }])
    assert.deepEqual(wordsIn(shared), { words: '', isOnlyLink: true })
})

test('an email with only a subject is read by its subject, and nothing at all is nothing', () => {
  assert.deepEqual(wordsIn({ title: 'Meeting moved to 3' }), { words: 'Meeting moved to 3', isOnlyLink: false })
  assert.deepEqual(wordsIn({}), { words: '', isOnlyLink: false })
})
