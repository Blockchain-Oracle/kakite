import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LETTERS, LONGEST_SENTENCE } from '../constants/reading.ts'
import { isSurelyEnglish } from './english.ts'
import { hardWordsIn, isHard } from './hard.ts'
import { linesOf } from './sentences.ts'

const texts = (letter: string) => linesOf(letter).map(({ text }) => text.trim())

test('a letter is cut into its sentences, and every word stays', () => {
  const lines = linesOf(LETTERS.en)
  assert.equal(lines.length, 7)
  assert.equal(lines.map(({ text }) => text).join('').replaceAll(/\s/g, ''), LETTERS.en.replaceAll(/\s/g, ''))
  assert.deepEqual([lines[6]?.isNewPart, lines[6]?.text, lines[6]?.signed], [true, 'Thanks,\nMarta', 'Thanks, Marta'])
})

test('she starts soon, and never breathes inside a date', () => {
  assert.deepEqual(texts(LETTERS.en).slice(0, 2), ['Hi, the water in the building will be off on Tuesday, January 12,', 'from 9 in the morning until 1.'])
  assert.deepEqual(texts('Hello Ana, your parcel is waiting at the post office on Bridge Road.'), ['Hello Ana,', 'your parcel is waiting at the post office on Bridge Road.'])
  assert.deepEqual(texts('If you cannot be there at two, please write to me or call the office before Friday, January 8.'), ['If you cannot be there at two,', 'please write to me or call the office before Friday, January 8.'])
})

test('names, times and numbers with a full stop in them stay whole', () => {
  assert.deepEqual(texts('Dr. Bello can see you at 9 a.m. on Friday. It costs 3.50 today.'), ['Dr. Bello can see you at 9 a.m. on Friday.', 'It costs 3.50 today.'])
  assert.deepEqual(texts('Ask Mr. J. Okoro. He knows.'), ['Ask Mr. J. Okoro.', 'He knows.'])
})

test('a long sentence is cut at a breath and loses nothing', () => {
  const long = `${'We looked at your form and it is complete, but one page is missing, '.repeat(5)}so please send it again.`
  const lines = linesOf(long)
  assert.ok(lines.length > 1 && lines.every(({ text }) => text.length <= LONGEST_SENTENCE))
  assert.equal(lines.map(({ text }) => text).join(''), long)
})

test('addresses are shown but not spelled out, and a line of dashes is not signed', () => {
  const [link, dashes] = linesOf('Send it to me@example.com or use https://example.com/a?b=c today.\n-----')
  assert.equal(link?.signed, 'Send it to the email address or use the link today.')
  assert.equal(dashes?.signed, undefined)
})

test('it only calls something English when it is sure', () => {
  assert.ok(isSurelyEnglish(LETTERS.en))
  assert.ok(isSurelyEnglish('Can you be there before Friday?'))
  for (const other of [LETTERS.es, 'Bonjour, votre rendez-vous est le 12 janvier.', 'Wir haben Ihre Nachricht bekommen und melden uns.', 'We hebben je bericht ontvangen, is dat goed?', 'Ok', 'O escritório estará fechado na segunda.']) assert.equal(isSurelyEnglish(other), false, other)
})

const hardOnes = (text: string) => hardWordsIn(text).flatMap((run) => (run.isHard ? run.text : []))

test('only words an English learner may never have met can be pressed', () => {
  assert.deepEqual(hardOnes('Failure to vacate the premises may result in forfeiture of your deposit.'), ['vacate', 'premises', 'forfeiture'])
  assert.deepEqual(['mandatory', 'reimbursement', 'eviction', 'overdue', 'ibuprofen'].filter((word) => !isHard(word)), [])
  assert.deepEqual(['checked', 'carries', 'moving', 'stopped', 'happily', 'unhappy', 'children', 'washing', 'taps', 'written', 'fridges', 'neighbours', 'cancelled', 'apologised'].filter(isHard), [])
  assert.deepEqual(hardOnes(LETTERS.en), [])
})

test('names, addresses and codes are never hard words, and no word is lost', () => {
  assert.deepEqual(hardOnes('Mr. Okonkwo said: write to billing@forfeiture.com or see www.vacate.org/tenancy, don’t wait.'), [])
  const text = 'Please vacate the premises, “forthwith”, by 9.'
  assert.equal(hardWordsIn(text).map((run) => run.text).join(''), text)
})
