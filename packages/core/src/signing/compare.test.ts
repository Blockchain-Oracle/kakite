import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compareReadings, factsChanged, factsIn, factsKept, saysTheSame } from './compare.ts'

const same: [string, string][] = [
  ['Cook the egg for ten minutes.', 'Cook the eggs for 10 minutes.'],
  ['The meeting is tomorrow at 9.', "The meeting is tomorrow at 9 o'clock."],
  ["I can't come tomorrow.", 'I cannot come tomorrow.'],
  ['Tell Sam I’ll be late.', 'Tell sam I will be late.'],
  ['See you all on Saturday!', 'See you all on Saturday.'],
  ['I’ll be there.', 'I will be there.'],
  ['Hello, how are you?', 'Hi, how are you?'],
  ['Meetings are at 9.', 'The meeting is at 9.'],
  ['Maybe Sam can come.', 'Perhaps Sam can come.'],
]
const different: [string, string, string[], string[]][] = [
  ["We don't need to change the date.", 'We need to change the date.', ["don't"], []],
  ['We need to change the date.', "We don't need to change the date.", [], ["don't"]],
  ['Call the bank on Friday.', 'Call the bank on Monday.', ['Friday'], ['Monday']],
  ['The meeting is Thursday at 3:30.', 'The meeting is Thursday at 2:30.', ['3:30'], ['2:30']],
  ['Take 500 milligrams.', 'Take 5 milligrams.', ['500'], ['5']],
  ['Can we meet on Thursday?', 'We can meet on Thursday.', [], []],
  ['Ask Maria to call me.', 'Ask Marta to call me.', ['Maria'], ['Marta']],
  ['Maria called me.', 'Marta called me.', ['Maria'], ['Marta']],
  ['Sam will be late today.', 'Tom will be late today.', ['Sam'], ['Tom']],
]

test('different wording, same facts', () => {
  for (const [a, b] of same) assert.equal(compareReadings(a, b).same, true, `${a} / ${b}`)
})

test('a changed fact is always caught, and named', () => {
  for (const [a, b, onlyInFirst, onlyInSecond] of different)
    assert.deepEqual(compareReadings(a, b), { same: false, onlyInFirst, onlyInSecond }, `${a} / ${b}`)
})

test('two readings about different things', () => {
  assert.equal(compareReadings('Thank you for watching!', 'Please send the report to the office.').same, false)
})

test('names, days, times, numbers and "not" are always found', () => {
  assert.deepEqual(factsIn("I can't come tomorrow. Can we meet Maria on Thursday at 3:30?"), ["can't", 'tomorrow', 'Maria', 'Thursday', '3:30'])
  assert.deepEqual(factsIn('Please don’t call me. Take 500 mg, not two.'), ['don’t', '500', 'not', 'two'])
  assert.deepEqual(factsIn('Please send me an email.'), [])
  assert.deepEqual(factsIn('See you there.\nRegards,\nThe office of Dr. Bello'), ['Dr', 'Bello'])
})

test('a sentence left out of a video is not the same', () => {
  assert.equal(saysTheSame('Please start without me.', "I'm running late. Please start without me."), false)
  assert.equal(saysTheSame("I'm running late, so please start without me.", "Please start without me; I'll be late."), true)
  assert.equal(saysTheSame('Maybe you can make it for dinner.', 'What can I make for dinner?'), false)
})

test('a message says which days, numbers and "not" it lost or made up', () => {
  assert.deepEqual(factsChanged("Tell my boss I can't come at 3.", "Hi, I can't come at 3."), { lost: [], added: [] })
  assert.deepEqual(factsChanged("Tell my boss I can't come at 3.", 'Hi, I can come in.'), { lost: ['not', '3'], added: [] })
  assert.deepEqual(factsChanged('Tell my boss I am sick.', "I'm sick and can't come in today."), { lost: [], added: ['not', 'today'] })
  assert.deepEqual(factsChanged('Tell them yes.', 'Yes, Tuesday at 9 works.', 'Can you come on Tuesday at 9?'), { lost: [], added: [] })
  assert.deepEqual(factsChanged('Tell mom I need twenty dollars.', 'I need $20.'), { lost: [], added: [] })
})

test('a rewrite may not touch a day, a number or a "not"', () => {
  const kept: [string, string][] = [
    ['I can not come tomorrow at 9.', "I can't come tomorrow at 9."],
    ['meeting friday 3:30 I will be late', 'I will be late for the meeting on Friday at 3:30.'],
    ['No, I did not pay the $240.', "No, I didn't pay the $240."],
    ['I need nine eggs.', 'I need 9 eggs.'],
    ['It costs $2,400.', 'It costs $2400.'],
    ['Meet at three thirty.', 'Meet at 3:30.'],
  ]
  for (const [from, to] of kept) assert.ok(factsKept(from, to), to)
  const lost: [string, string][] = [
    ['I can not come tomorrow at 9.', 'I can come tomorrow at 9.'],
    ['I will come Friday.', 'I will come on Saturday.'],
    ['I owe you $240.', 'I owe you $24.'],
    ['The report is late.', 'The report is late, but I will send it by Friday.'],
    ['I will come.', "I won't come."],
  ]
  for (const [from, to] of lost) assert.ok(!factsKept(from, to), to)
})

test('"may" is a month only where a month can stand', () => {
  assert.deepEqual(factsIn('You may bring one guest. May I come too?'), ['one'])
  for (const text of ['See you in may.', 'It opens on 5 May.', 'May 5 is fine.', 'The party is in May.']) assert.ok(factsIn(text).some((fact) => /^may$/i.test(fact)), text)
  assert.equal(compareReadings('You may come on Friday.', 'You can come on Friday.').same, true)
})
