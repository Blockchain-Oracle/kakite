// Somebody who talks without a stop is signed in pieces, while they're still talking. When it turns out that "can" was "can't", whoever saw it signed has to be told.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sentencesFrom, type Sentence } from '../src/hearing/sentences.ts'
import { isNotLost, saysOther, sharedOut } from '../src/signing/same-words.ts'
import { meantBy, SAY, steerOf, withoutOurs } from '../src/talk/steer.ts'

const LONG_ONE = 'I can come and see you on Friday because I have the car and then we can go to the shop'
function heard(steps: [words: string, at: number, isFinal?: boolean][]) {
  const all: Sentence[] = [],
    hear = sentencesFrom({ language: 'en-US', draft: () => {}, sentence: (one) => all.push(one) })
  for (const [words, at, isFinal = false] of steps)
    hear({ id: 'a', words, isFinal, unsure: [] } as Parameters<typeof hear>[0], at)
  return all
}

test('a “can” that turns out to be “can’t” is said again, and the rest of it stays as it was', () => {
  const all = heard([
    [LONG_ONE, 0],
    [LONG_ONE, 1500],
    [LONG_ONE.replace('can', 'can’t'), 3000, true],
  ])
  assert.ok(all.length >= 3)
  const [first] = all,
    right = all.filter((one) => one.id === first!.id && one.again)
  assert.equal(right.length, 1)
  assert.equal(right[0]!.again, 'meaning')
  assert.match(right[0]!.words, /^I can’t come/)
})
test('another way to write the same isn’t a correction', () => {
  const all = heard([
    [LONG_ONE, 0],
    [LONG_ONE, 1500],
    [LONG_ONE.replace('the car', 'a car'), 3000, true],
  ])
  assert.ok(!all.some((one) => one.again === 'meaning'))
  for (const [was, now] of [
    ['bring fourteen eggs', 'Bring 14 eggs.'],
    ['come at half past four', 'Come at 4:30.'],
    ['it costs twenty five dollars', 'It costs 25 dollars.'],
    ['tell tola I said hi', 'Tell Tola I said hi.'],
    ["I don't want it", 'I don’t want it.'],
    ['which one do you want', 'Which 1 do you want?'],
  ] as const)
    assert.equal(saysOther(was, now, true), false, `${was} · ${now}`)
})
test('a number, a day, a name or a “not” that’s another one is', () => {
  for (const [was, now] of [
    ['bring forty eggs', 'Bring 14 eggs.'],
    ['it is here yet', 'It isn’t here yet.'],
    ['come on Tuesday', 'Come on Thursday.'],
    ['uncle ton called', 'Uncle Tunde called.'],
    ['nobody can come', 'Somebody can come.'],
  ] as const)
    assert.equal(saysOther(was, now, true), true, `${was} · ${now}`)
  assert.equal(saysOther('puedo venir', 'no puedo venir', false), true)
})
test('a draft that changes for a moment and back isn’t one either', () => {
  const all = heard([
    [LONG_ONE, 0],
    [LONG_ONE, 1500],
    [LONG_ONE.replace('can', 'can’t'), 1700],
    [LONG_ONE, 2000],
    [LONG_ONE, 3500],
    [LONG_ONE, 4000, true],
  ])
  assert.ok(!all.some((one) => one.again))
})
test('a “not”, a number or a name that belongs to something else now is one, too', () => {
  for (const [was, now] of [
    ['I can come Monday but I can’t come Tuesday', 'I can’t come Monday but I can come Tuesday'],
    ['15 minutes not 50', '50 minutes not 15'],
    ['fifteen minutes not fifty', '50 minutes, not 15'],
    ['I didn’t say he can come', 'I did say he can’t come'],
    ['tell Maria that Tunde is here', 'tell Tunde that Maria is here'],
    ['come at 3 pm', 'come at 3 am'],
    ['Monday not Tuesday', 'Tuesday not Monday'],
  ] as const)
    assert.equal(saysOther(was, now, true), true, `${was} · ${now}`)
  for (const [was, now] of [
    ['I can not come', 'I can’t come'],
    ['I am here in the morning', 'I’m here in the morning'],
    ['I cannot come on Monday', 'I can’t come on Monday.'],
    ['two coffees and three teas', '2 coffees and 3 teas'],
  ] as const)
    assert.equal(saysOther(was, now, true), false, `${was} · ${now}`)
  assert.equal(
    saysOther('puedo el lunes pero no puedo el martes', 'no puedo el lunes pero puedo el martes', false),
    true,
  )
  assert.equal(saysOther('je ne peux pas venir', 'je peux pas venir', false), false)
})
test('one “not” doesn’t stand in for another one that got lost', () => {
  assert.equal(
    isNotLost('Puedo el lunes, pero no puedo el martes', 'I can’t on Monday, but I can on Tuesday', false),
    true,
  )
  assert.equal(isNotLost('No puedo el lunes. No tengo coche.', 'I can’t on Monday. I have a car.', false), true)
  assert.equal(
    isNotLost('No puedo el lunes, pero puedo el martes', 'I can’t on Monday, but I can on Tuesday', false),
    false,
  )
  assert.equal(isNotLost('Don’t come today', 'No vengas hoy', true), false)
  assert.equal(isNotLost('Don’t come today', 'Ven hoy', true), true)
  assert.equal(
    isNotLost(
      'I can’t come Monday and I can come Tuesday',
      'Puedo venir el lunes y no puedo venir el martes',
      true,
      'es',
    ),
    true,
  )
  assert.equal(isNotLost('No quiero pan y no quiero leche', 'I don’t want bread and milk', false, 'es'), false)
})
test('our own voice is taken out, and an answer that only sounds like it isn’t', () => {
  assert.equal(withoutOurs('can you come on Monday', 'Can you come on Monday?'), '')
  assert.equal(withoutOurs('can you come on Monday yes I can', 'Can you come on Monday?'), 'yes I can')
  assert.equal(withoutOurs('can’t you come on Monday', 'Can you come on Monday?'), 'can’t you come on Monday')
  assert.equal(withoutOurs('two coffees at 50', 'Two coffees at 15.'), 'two coffees at 50')
  assert.equal(withoutOurs('we need 15 boxes', 'We need 3 boxes.'), 'we need 15 boxes')
})
test('a new wish isn’t a correction, and nobody is asked to talk slower by accident', () => {
  assert.equal(meantBy('I want two coffees', 'I want two teas')?.isSure, false)
  assert.equal(meantBy('I want two coffees', 'I want two teas')?.words, 'Sorry, I meant teas, not coffees.')
  assert.equal(meantBy('I can come on Friday', 'I can’t come on Friday')?.isSure, true)
  assert.equal(meantBy('I want coffee with milk', 'I want tea without milk')?.isSure ?? false, false)
  assert.equal(meantBy('I can come on Friday', 'I can come on Friday evening'), undefined)
  for (const its of ['fast', 'go fast', 'go slow', 'slow down', 'too fast']) assert.equal(steerOf(its), undefined, its)
  for (const its of ['slower please', 'talk slower', 'slow']) assert.equal(steerOf(its), SAY.slower, its)
})
test('a sentence that two of them said is put right for each of them', () => {
  const was = ['Can you come on Friday?', 'Yes I can come at three.']
  assert.deepEqual(sharedOut(was, 'can you come on Friday yes I can’t come at three'), [
    'can you come on Friday',
    'yes I can’t come at three',
  ])
  assert.deepEqual(sharedOut(was, 'can you all come on Friday yes I can come'), [
    'can you all come on Friday',
    'yes I can come',
  ])
  assert.deepEqual(sharedOut(was, 'can’t you come on Friday no I can come at three'), [
    'can’t you come on Friday',
    'no I can come at three',
  ])
})
