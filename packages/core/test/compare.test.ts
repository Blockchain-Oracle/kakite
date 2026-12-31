import assert from 'node:assert/strict'
import { test } from 'node:test'
import { numbersChanged } from '../src/signing/same-numbers.ts'
import { compareReadings, factsChanged, factsIn, namesChanged, turnedAround } from '../src/signing/same-words.ts'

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
  assert.deepEqual(factsIn("I can't come tomorrow. Can we meet Maria on Thursday at 3:30?"), [
    "can't",
    'tomorrow',
    'Maria',
    'Thursday',
    '3:30',
  ])
  assert.deepEqual(factsIn('Please don’t call me. Take 500 mg, not two.'), ['don’t', '500', 'not', 'two'])
  assert.deepEqual(factsIn('Please send me an email.'), [])
  assert.deepEqual(factsIn('See you there.\nRegards,\nThe office of Dr. Bello'), ['Dr', 'Bello'])
})

test('a message says which days, numbers and "not" it lost or made up', () => {
  assert.deepEqual(factsChanged("Tell my boss I can't come at 3.", "Hi, I can't come at 3."), { lost: [], added: [] })
  assert.deepEqual(factsChanged("Tell my boss I can't come at 3.", 'Hi, I can come in.'), {
    lost: ['not', '3'],
    added: [],
  })
  assert.deepEqual(factsChanged('Tell my boss I am sick.', "I'm sick and can't come in today."), {
    lost: [],
    added: ['not', 'today'],
  })
  assert.deepEqual(factsChanged('Tell them yes.', 'Yes, Tuesday at 9 works.', 'Can you come on Tuesday at 9?'), {
    lost: [],
    added: [],
  })
  assert.deepEqual(factsChanged('Tell mom I need twenty dollars.', 'I need $20.'), { lost: [], added: [] })
})

test('a word or a zero that isn’t a fact doesn’t stop a good message', () => {
  const none = { lost: [], added: [] }
  assert.deepEqual(factsChanged('The paper says 540. Which one?', 'The paper says $540. Which is right?'), none)
  assert.deepEqual(factsChanged('The 7:15 train, not the 8.', 'The 7:15 train, not the 8:00.'), none)
  assert.deepEqual(factsChanged('Wash the car, call Mum, pay 90.', '1. Wash the car.\n2. Call Mum.\n3. Pay 90.'), none)
  assert.deepEqual(factsChanged('One pill at 8.', 'Two pills at 8.'), { lost: [], added: ['2'] })
})

test('a change that turns a yes into a no says where', () => {
  assert.equal(
    turnedAround('Hi Marta. I can come at 11. I bring cake.', "Hi Marta. I can't come at 11. I bring cake."),
    "I can't come at 11.",
  )
  assert.equal(turnedAround("Hi Marta. I can't come at 11.", 'Hi Marta. I can come at 11.'), 'I can come at 11.')
  assert.equal(turnedAround("I can't come at 11.", "I'm unable to come at 11."), undefined)
  // One of two.
  assert.equal(
    turnedAround("I can't come. I can't call you either.", "I can't come. I can call you."),
    'I can call you.',
  )
  // Two became one, and one was left out.
  assert.equal(
    turnedAround(
      "I can't come on Friday. I bring cake on Sunday.",
      "I can't come on Friday, but I bring cake on Sunday.",
    ),
    undefined,
  )
  // One became two, and its "not" is in one of them.
  assert.equal(
    turnedAround(
      "Hi Sam, sorry I can't come to the meeting on Tuesday.",
      'Hi Sam,\n\nI am sorry I cannot come to the meeting on Tuesday.',
    ),
    undefined,
  )
  assert.equal(turnedAround("I can come on Friday. Don't wait for the cake.", 'I can come on Friday.'), undefined)
})

test('a message says which names it lost or made up', () => {
  assert.deepEqual(namesChanged('Yesterday Dana tell Luis.', 'Yesterday Dana told Luis.'), { lost: [], added: [] })
  assert.deepEqual(namesChanged('I meet Maria today.', 'Today I’m meeting Marta.'), {
    lost: ['Maria'],
    added: ['Marta'],
  })
  assert.deepEqual(namesChanged('buy eggs, dish soap', 'Buy:\n- Eggs\n- Dish soap\n\nThank you'), {
    lost: [],
    added: [],
  })
})

test('a translation keeps every number', () => {
  const right: [string, string][] = [
    ['The meeting is at 3:30.', 'La riunione è alle 3:30.'],
    ['Come at 3 PM.', 'Venez à 15 h.'],
    ['It costs $1,200.50.', 'Cuesta 1.200,50 dólares.'],
    ['I need 3 tickets for the 14th.', 'أحتاج ٣ تذاكر ليوم ١٤.'],
    ['Take one pill twice a day.', 'Nimm 1 Tablette 2-mal am Tag.'],
    ['1. Wash\n2. Dry', '- Lavar\n- Secar'],
  ]
  for (const [english, other] of right)
    assert.deepEqual(numbersChanged(english, other), { lost: [], added: [] }, `${english} / ${other}`)
  assert.deepEqual(numbersChanged('The meeting is at 3:30.', 'La riunione è alle 15:30.'), {
    lost: ['3'],
    added: ['15'],
  })
  assert.deepEqual(numbersChanged('Room 14 on the 9th.', 'Oda 41, ayın 9’u.'), { lost: ['14'], added: ['41'] })
})
