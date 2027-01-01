// What they say in a talk: written down while they say it, signed when it's a sentence, and put right when it was heard wrong.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Fault } from '../src/faults.ts'
import { TALK } from '../src/talk/numbers.ts'
import { SAY } from '../src/talk/steer.ts'
import { passes } from './clock.ts'
import { pretendTalk } from './pretend-talk.ts'

test('a draft becomes a sentence, and then it’s signed', async () => {
  const { talk, ears, hears, theirs, signs } = pretendTalk()
  talk.open()
  assert.equal(talk.now.phase, 'opening')
  await passes(5)
  assert.equal(talk.now.phase, 'going')
  assert.equal(talk.level(), 0.25)
  ears[0]!.sound(true)
  assert.equal(talk.now.turn, 'talking')
  hears('a', 'do you want', false)
  assert.equal(theirs()[0]!.isDraft, true)
  assert.equal(theirs()[0]!.words, 'do you want')
  hears('a', 'do you want milk', false)
  assert.equal(theirs().length, 1)
  assert.deepEqual(signs(), [])
  hears('a', 'do you want milk')
  const [line] = theirs()
  assert.equal(theirs().length, 1)
  assert.equal(line!.isDraft, false)
  assert.equal(line!.words, 'Do you want milk?')
  assert.deepEqual(line!.signed, { from: 0, to: 1 })
  assert.deepEqual(signs(), ['Do you want milk?'])
  assert.equal(talk.now.turn, 'signing')
  hears('b', 'it is fresh today')
  assert.deepEqual(theirs()[1]!.signed, { from: 1, to: 2 })
  talk.end()
})

test('hands up: whoever signs to them waits', async () => {
  const { talk, hears } = pretendTalk()
  talk.open()
  await passes(5)
  hears('a', 'do you want milk')
  talk.hands('up')
  assert.equal(talk.now.turn, 'you')
  assert.equal(talk.now.signer!.now.phase, 'waiting')
  talk.hands('read')
  assert.equal(talk.now.turn, 'reading')
  assert.equal(talk.now.signer!.now.phase, 'coming')
  talk.end()
})

test('our own voice coming back is nobody’s sentence, and what they said over it stays', async () => {
  const { talk, hears, theirs, said, ends } = pretendTalk({ isOnLink: true })
  talk.open()
  await passes(5)
  talk.say('Can you come to the shop on Friday?')
  await passes(5)
  assert.equal(said.length, 1)
  hears('a', 'can you', false)
  assert.deepEqual(theirs(), [])
  hears('a', 'can you come to the shop on Friday')
  assert.deepEqual(theirs(), [])
  await ends()
  hears('b', 'can you come to the shop on friday yes I can')
  assert.deepEqual(
    theirs().map(({ words }) => words),
    ['Yes I can.'],
  )
  talk.end()
})

test('“again?” is said as a whole sentence, and at once', async () => {
  const { talk, hears, said, yours } = pretendTalk()
  talk.open()
  await passes(5)
  talk.tell('again?')
  assert.equal(yours()[0]!.words, 'again?')
  assert.equal(yours()[0]!.is, 'held')
  talk.takeBack()
  hears('a', 'the bus leaves at ten')
  talk.tell('again?')
  assert.equal(yours()[0]!.words, SAY.again)
  assert.equal(yours()[0]!.is, 'waits')
  await passes(5)
  assert.deepEqual(said, [{ words: SAY.again, loud: undefined }])
  talk.end()
})

const LONG_ONE = 'I can come and see you on Friday because I have the car and then we can go to the shop'
test('signed already, and then it was “can’t”: it’s put right, and signed once more as a correction', async () => {
  const { talk, hears, theirs, signs } = pretendTalk()
  talk.open()
  await passes(5)
  hears('a', LONG_ONE, false)
  await passes(1_450)
  hears('a', LONG_ONE, false)
  const [first] = theirs()
  assert.equal(first!.isDraft, false)
  assert.match(first!.words, /^I can come/)
  assert.equal(signs().length, 1)
  hears('a', LONG_ONE.replace('can', 'can’t'))
  const right = theirs()[0]!
  assert.equal(right.id, first!.id)
  assert.equal(right.isPutRight, true)
  assert.match(right.words, /^I can’t come/)
  assert.ok(signs().includes(TALK.correction))
  assert.ok(signs().includes(right.words))
  assert.deepEqual(right.signed!.from, 1)
  talk.end()
})

test('another language is put into English first, and what may have lost its “not” isn’t signed', async () => {
  const { talk, hears, theirs, signs } = pretendTalk({
    into: async (words) => {
      if (words.includes('mal')) throw new Fault('openai-down')
      return words.includes('no') ? { words: 'I can come.', lost: 'not' } : { words: 'The milk is fresh.' }
    },
  })
  talk.open()
  await passes(5)
  hears('a', 'la leche está fresca', true, { language: 'es' })
  assert.deepEqual(signs(), [])
  assert.equal(talk.now.language, 'es')
  await passes(5)
  assert.equal(theirs()[0]!.english, 'The milk is fresh.')
  hears('b', 'no puedo venir', true, { language: 'es' })
  hears('c', 'todo mal', true, { language: 'es' })
  await passes(5)
  assert.equal(theirs()[1]!.lost, 'not')
  assert.equal(theirs()[2]!.why?.code, 'openai-down')
  assert.deepEqual(signs(), ['The milk is fresh.', 'I’m not sure what they said.', 'Look at the words.'])
  talk.signAgain(theirs()[1]!.id)
  assert.equal(signs().at(-1), 'I can come.')
  assert.equal(theirs()[1]!.isSure, true)
  talk.end()
})

test('two languages at one table, each sentence in its own, and what’s only a guess is shown and not signed (rule 52)', async () => {
  const { talk, hears, theirs, signs } = pretendTalk({ into: async () => ({ words: 'I need one more day.' }) })
  talk.open()
  await passes(5)
  hears('a', 'She comes at four', true)
  hears('b', 'Necesito un día más.', true, { language: 'es' })
  await passes(5)
  hears('c', 'see clara poor is so', false, { isGuess: true })
  hears('c', 'see clara poor is so', true, { isGuess: true })
  await passes(5)
  hears('d', 'Is that fine with you', true)
  await passes(5)
  assert.deepEqual(
    theirs().map(({ words, english, language, isGuess }) => [words, english, language, Boolean(isGuess)]),
    [
      ['She comes at four.', undefined, undefined, false],
      ['Necesito un día más.', 'I need one more day.', 'es', false],
      ['see clara poor is so', undefined, undefined, true],
      ['Is that fine with you?', undefined, undefined, false],
    ],
  )
  assert.deepEqual(signs(), ['She comes at four.', 'I need one more day.', 'Is that fine with you?'])
  talk.end()
})

test('while somebody learns a sign, what the others say is signed afterwards, and a try is for nobody else', async () => {
  const { talk, hears, theirs, yours, signs } = pretendTalk()
  talk.open()
  await passes(5)
  const ends = talk.teaches()
  hears('a', 'do you want milk')
  assert.equal(theirs()[0]!.signed, undefined)
  talk.shows('Milk.')
  assert.deepEqual(signs(), ['Milk.'])
  const got: string[] = [],
    stops = talk.tries((words) => got.push(words))
  assert.equal(talk.isTrying, true)
  talk.signed('milk')
  stops()
  assert.equal(talk.isTrying, false)
  assert.deepEqual(got, ['milk'])
  assert.deepEqual(yours(), [])
  ends()
  await passes(5)
  assert.deepEqual(signs(), ['Milk.', 'Do you want milk?'])
  assert.deepEqual(theirs()[0]!.signed, { from: 1, to: 2 })
  talk.end()
})

test('they’d rather read: nobody signs any more, and the words stay', async () => {
  const { talk, hears, theirs } = pretendTalk()
  talk.open()
  await passes(5)
  hears('a', 'do you want milk')
  talk.reads(true)
  assert.equal(talk.now.signer, undefined)
  assert.equal(theirs()[0]!.signed, undefined)
  hears('b', 'it is fresh today')
  assert.equal(talk.now.signer, undefined)
  assert.equal(theirs().length, 2)
  talk.end()
})
