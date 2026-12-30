// Somebody who talks without a stop is signed in pieces, while they're still talking. When it turns out that "can" was "can't", whoever saw it signed has to be told.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sentencesFrom, type Sentence } from '../src/hearing/sentences.ts'
import { saysOther } from '../src/signing/compare.ts'

const LONG_ONE = 'I can come and see you on Friday because I have the car and then we can go to the shop'
function heard(steps: [words: string, at: number, isFinal?: boolean][]) {
  const all: Sentence[] = [], hear = sentencesFrom({ language: 'en-US', draft: () => {}, sentence: (one) => all.push(one) })
  for (const [words, at, isFinal = false] of steps) hear({ id: 'a', words, isFinal, unsure: [] } as Parameters<typeof hear>[0], at)
  return all
}

test('a “can” that turns out to be “can’t” is said again, and the rest of it stays as it was', () => {
  const all = heard([[LONG_ONE, 0], [LONG_ONE, 1500], [LONG_ONE.replace('can', 'can’t'), 3000, true]])
  assert.ok(all.length >= 3)
  const [first] = all, right = all.filter((one) => one.id === first!.id && one.again)
  assert.equal(right.length, 1)
  assert.equal(right[0]!.again, 'meaning')
  assert.match(right[0]!.words, /^I can’t come/)
})
test('another way to write the same isn’t a correction', () => {
  const all = heard([[LONG_ONE, 0], [LONG_ONE, 1500], [LONG_ONE.replace('the car', 'a car'), 3000, true]])
  assert.ok(!all.some((one) => one.again === 'meaning'))
  for (const [was, now] of [['bring fourteen eggs', 'Bring 14 eggs.'], ['come at half past four', 'Come at 4:30.'], ['it costs twenty five dollars', 'It costs 25 dollars.'], ['tell tola I said hi', 'Tell Tola I said hi.'], ['I don\'t want it', 'I don’t want it.'], ['which one do you want', 'Which 1 do you want?']] as const) assert.equal(saysOther(was, now, true), false, `${was} · ${now}`)
})
test('a number, a day, a name or a “not” that’s another one is', () => {
  for (const [was, now] of [['bring forty eggs', 'Bring 14 eggs.'], ['it is here yet', 'It isn’t here yet.'], ['come on Tuesday', 'Come on Thursday.'], ['uncle ton called', 'Uncle Tunde called.'], ['nobody can come', 'Somebody can come.']] as const) assert.equal(saysOther(was, now, true), true, `${was} · ${now}`)
  assert.equal(saysOther('puedo venir', 'no puedo venir', false), true)
})
test('a draft that changes for a moment and back isn’t one either', () => {
  const all = heard([[LONG_ONE, 0], [LONG_ONE, 1500], [LONG_ONE.replace('can', 'can’t'), 1700], [LONG_ONE, 2000], [LONG_ONE, 3500], [LONG_ONE, 4000, true]])
  assert.ok(!all.some((one) => one.again))
})
