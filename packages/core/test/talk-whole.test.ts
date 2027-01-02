// A talk from its start to its end: the microphone, your turn, what you missed, what isn't written down, and what's left of it.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Fault } from '../src/faults.ts'
import { TALK } from '../src/talk/numbers.ts'
import { passes } from './clock.ts'
import { pretendTalk } from './pretend-talk.ts'

test('the microphone goes, and comes back by itself', async () => {
  const { talk, ears, mics, hears, theirs } = pretendTalk({ isOnLink: true })
  talk.open()
  await passes(5)
  hears('a', 'do you want', false)
  mics[0]!.goes()
  assert.equal(talk.now.deaf?.code, 'mic-gone')
  assert.equal(talk.now.phase, 'going')
  // What was heard of it was still said.
  assert.equal(theirs()[0]!.isDraft, false)
  assert.equal(theirs()[0]!.words, 'Do you want?')
  await passes(30)
  assert.equal(talk.now.deaf, undefined)
  assert.equal(mics.length, 2)
  assert.equal(ears.length, 2)
  assert.deepEqual(
    mics.map(({ isClosed }) => isClosed),
    [true, false],
  )
  talk.end()
  assert.equal(mics[1]!.isClosed, true)
})

test('they say it should stop listening, and one press later it listens again', async () => {
  const { talk, mics, hears, theirs } = pretendTalk()
  talk.rest()
  assert.equal(talk.now.phase, 'opening')
  talk.open()
  await passes(5)
  hears('a', 'do you want', false)
  talk.rest()
  assert.equal(talk.now.phase, 'rests')
  assert.equal(mics[0]!.isClosed, true)
  assert.equal(theirs()[0]!.isDraft, false)
  talk.goOn()
  await passes(5)
  assert.equal(talk.now.phase, 'going')
  assert.equal(mics.length, 2)
  talk.end()
  talk.rest()
  assert.equal(talk.now.phase, 'over')
})

test('37: nobody talks for minutes. It says that it’s still listening, and it never stops by itself', async () => {
  const { talk, mics, hears } = pretendTalk({ isOnLink: true })
  talk.open()
  await passes(TALK.quietAfterMs - 1_000)
  assert.ok(!talk.now.isQuiet)
  await passes(2_000)
  assert.equal(talk.now.isQuiet, true)
  await passes(TALK.quietAfterMs)
  assert.equal(talk.now.phase, 'going')
  assert.equal(mics[0]!.isClosed, false)
  hears('a', 'are you still there')
  assert.equal(talk.now.isQuiet, false)
  talk.end()
})

test('37: it stopped listening because they said so. What they sign then doesn’t open the microphone again', async () => {
  const { talk, mics } = pretendTalk()
  talk.open()
  await passes(5)
  talk.rest()
  talk.signed('One more thing.')
  await passes(30)
  assert.equal(talk.now.phase, 'rests')
  assert.equal(mics.length, 1)
  talk.end()
})

test('78: the key comes while a sentence waits to be said. It isn’t said, and it comes back', async () => {
  const { talk, said, yours } = pretendTalk()
  talk.open()
  await passes(5)
  talk.signed('What do I have tomorrow?')
  await passes(50)
  assert.equal(talk.unsaid(), 'What do I have tomorrow?')
  assert.deepEqual(yours(), [])
  assert.equal(talk.now.taken, undefined)
  await passes(TALK.holdsMs.signed + 100)
  assert.deepEqual(said, [])
  talk.end()
})

test('a call has its own way back, and a microphone that isn’t allowed isn’t asked for again', async () => {
  const inCall = pretendTalk()
  inCall.talk.open()
  await passes(5)
  inCall.mics[0]!.goes()
  await passes(30)
  assert.equal(inCall.talk.now.deaf?.code, 'mic-gone')
  assert.equal(inCall.mics.length, 1)
  inCall.talk.end()

  let tries = 0
  const { talk } = pretendTalk({
    isOnLink: true,
    call: {
      opens: async () => {
        tries += 1
        throw new Fault('mic-off')
      },
      voice: { can: () => false, say: async () => 'cannot', wake() {}, stop() {}, close() {} },
    },
  })
  talk.open()
  await passes(30)
  assert.equal(talk.now.deaf?.code, 'mic-off')
  assert.equal(talk.now.phase, 'going')
  assert.equal(tries, 1)
  talk.end()
})

test('3: nobody hears a sentence that isn’t yours, not even a hello at the start of a call', async () => {
  const { talk, yours } = pretendTalk()
  talk.tell('I need one more day.')
  talk.tell('The blue one is mine.')
  assert.deepEqual(
    yours().map(({ words }) => words),
    ['I need one more day.', 'The blue one is mine.'],
  )
  talk.end()
})

test('your turn: said and shown, and louder when it’s asked for again', async () => {
  const { talk, said, yours, ends } = pretendTalk()
  assert.equal(talk.asked('my turn'), true)
  assert.equal(yours()[0]!.loud, 1)
  assert.equal(talk.now.wants?.times, 1)
  await passes(5)
  await ends()
  talk.myTurn()
  await passes(5)
  assert.deepEqual(
    said.map(({ loud }) => loud),
    [1, 2],
  )
  assert.match(said[1]!.words, /^Excuse me! I’d like to say something/)
  assert.equal(talk.asked('what time is it'), false)
  talk.end()
})

test('“what did I miss?” is the last of it, short, and signed at once', async () => {
  const { talk, hears, asksShort, signs, ends } = pretendTalk()
  talk.open()
  await passes(5)
  talk.missed()
  assert.equal(talk.now.missed!.is, 'not')
  talk.knowsIt()
  assert.equal(talk.now.missed, undefined)
  hears('a', 'can we meet on Friday')
  for (const [i, words] of ['the papers are here', 'the man comes at nine', 'he brings the key'].entries())
    hears(`more ${i}`, words)
  talk.say('Friday is good.')
  await passes(5)
  await ends()
  hears('b', 'then come at ten', false)
  assert.equal(talk.asked('what did I miss?'), true)
  assert.equal(talk.now.missed!.is, 'reading')
  await passes(5)
  assert.deepEqual(asksShort, [
    'They: Can we meet on Friday?\nThey: The papers are here.\nThey: The man comes at nine.\nThey: He brings the key.\nMe: Friday is good.',
  ])
  assert.partialDeepStrictEqual(talk.now.missed, { is: 'here', words: 'They want to meet on Friday.' })
  assert.equal(signs().at(-1), 'They want to meet on Friday.')
  assert.equal(talk.now.signer!.now.at, signs().length - 1)
  talk.lastWords()
  assert.equal(talk.now.missed, undefined)
  assert.equal(signs().at(-1), 'He brings the key.')
  talk.end()
})

test('it was only a little, so it’s signed just as they said it, and nobody is asked to make it short', async () => {
  const { talk, hears, theirs, asksShort, signs } = pretendTalk()
  talk.open()
  await passes(5)
  hears('a', 'can we meet on Friday')
  hears('b', 'then bring the key')
  const before = signs().length
  talk.missed()
  await passes(5)
  assert.deepEqual(asksShort, [])
  assert.partialDeepStrictEqual(talk.now.missed, { is: 'again', these: theirs().map(({ id }) => id) })
  assert.deepEqual(signs().slice(before), ['Can we meet on Friday?', 'Then bring the key.'])
  // The line under each of them runs once more.
  assert.deepEqual(
    theirs().map(({ signed }) => signed?.from),
    [before, before + 1],
  )
  assert.equal(talk.now.signer!.now.at, before)
  talk.end()
})

test('what’s still to be signed is made short, and what’s being signed goes on there', async () => {
  const { talk, hears, theirs, asksShort, signs } = pretendTalk()
  talk.open()
  await passes(5)
  for (const [id, words] of [
    ['a', 'we can meet at the big station in the middle of the town on Friday morning before the train leaves'],
    [
      'b',
      'then I will bring the papers and you bring the key so that we have everything with us when the man from the bank comes',
    ],
  ] as const)
    hears(id, words)
  assert.ok(talk.now.behind > 8)
  talk.shorter()
  assert.equal(talk.now.shortens, 'reading')
  await passes(5)
  assert.equal(asksShort.length, 1)
  assert.equal(talk.now.shortens, undefined)
  assert.equal(signs().at(-1), 'They want to meet on Friday.')
  assert.equal(talk.now.signer!.now.at, 2)
  assert.deepEqual(
    theirs().map(({ signed }) => signed),
    [
      { from: 2, to: 3 },
      { from: 2, to: 3 },
    ],
  )
  talk.end()
})

test('nothing is written down: only what’s being said right now is here, and nothing of it is left', async () => {
  const { talk, hears, theirs, asksShort } = pretendTalk()
  talk.open()
  await passes(5)
  hears('a', 'the first thing')
  hears('b', 'the second thing')
  talk.forget(true)
  assert.equal(talk.now.isForgetting, true)
  assert.deepEqual(
    theirs().map(({ words, isUnkept }) => ({ words, isUnkept })),
    [{ words: 'The second thing.', isUnkept: true }],
  )
  hears('c', 'the third thing')
  assert.deepEqual(
    theirs().map(({ words }) => words),
    ['The third thing.'],
  )
  assert.equal(talk.isUnkept(theirs()[0]!), true)
  talk.missed()
  await passes(5)
  assert.deepEqual(asksShort, [])
  talk.forget(false)
  hears('d', 'the fourth thing')
  hears('e', 'the fifth thing')
  talk.end()
  assert.deepEqual(
    theirs().map(({ words }) => words),
    ['The fourth thing.', 'The fifth thing.'],
  )
})

test('what’s left at the end is what was really said and heard', async () => {
  const { talk, hears, yours, theirs, upTo, ends, mics } = pretendTalk()
  let told = 0
  const stops = talk.listen(() => {
    told += 1
  })
  talk.open()
  await passes(5)
  hears('a', 'do you want milk')
  talk.say('Yes, please.')
  await passes(5)
  await ends()
  hears('b', 'it is on the', false)
  talk.say('Thank you very much.')
  await passes(2_100)
  upTo(5)
  talk.say('This one still waits.')
  talk.tell('And this one is held.')
  talk.end()
  assert.equal(talk.now.phase, 'over')
  assert.equal(talk.now.isQuiet, false)
  assert.deepEqual(
    theirs().map(({ words, isDraft }) => ({ words, isDraft })),
    [
      { words: 'Do you want milk?', isDraft: false },
      { words: 'it is on the', isDraft: false },
    ],
  )
  assert.deepEqual(
    yours().map(({ words, is, isCut = false }) => ({ words, is, isCut })),
    [
      { words: 'Yes, please.', is: 'said', isCut: false },
      { words: 'Thank you very much.', is: 'said', isCut: true },
    ],
  )
  assert.equal(mics[0]!.isClosed, true)
  stops()
  const before = told
  talk.tell('Nobody hears this.')
  talk.end()
  await passes(5)
  assert.equal(told, before)
  assert.equal(yours().length, 2)
})
