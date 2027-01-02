import assert from 'node:assert/strict'
import { test } from 'node:test'
import { asksForAnswers, toSay, whichOffered } from '../src/asking/answers.ts'
import { gapsIn, leftOut, saidToGap } from '../src/cards/card.ts'
import { numbersMadeUp } from '../src/signing/same-numbers.ts'

const LETTER = 'Hi Maya! You’ll have it [when?]. See you.'
const into = (said: string, words = LETTER, [gap] = gapsIn({ words })) => saidToGap(words, gap!, said)?.words

test('what they sign goes into the open spot the way it’s said there', () => {
  assert.equal(into('On Thursday.'), 'Hi Maya! You’ll have it on Thursday. See you.')
  assert.equal(into('It’s on Thursday.'), 'Hi Maya! You’ll have it on Thursday. See you.')
  assert.equal(into('Maya'), 'Hi Maya! You’ll have it Maya. See you.')
  assert.equal(into('20 euros', 'It costs [how much?].'), 'It costs 20 euros.')
  assert.equal(into('the blue one', '[Which one?] is mine.'), 'The blue one is mine.')
})

test('a wish, a question or a yes to send never lands in the letter', () => {
  for (const said of [
    'Shorter',
    'Make it warmer',
    'Change the day',
    'Send it',
    'What should I say?',
    'When is it?',
    'I already told her that yesterday evening at the shop',
  ])
    assert.equal(into(said), undefined, said)
})

test('only a question in brackets is open, and it can be left out', () => {
  assert.deepEqual(gapsIn({ words: 'See [1], [note] and [[when?]]. It’s [when?].' }), ['[when?]'])
  assert.deepEqual(gapsIn({ words: LETTER, fixed: true }), [])
  assert.doesNotMatch(leftOut(LETTER, '[when?]') ?? '', /when/)
  // With nothing else in it, "leave that out" isn't what they want to say to her.
  const none = saidToGap('It costs [how much?].', '[how much?]', 'Leave that out')
  assert.ok(none?.says && none.words === undefined)
})

test('a number, a day or a price that nobody told it is found', () => {
  assert.ok(numbersMadeUp('When can you finish the design?', 'It’s ready at 5.').length)
  assert.equal(numbersMadeUp('Can you come at 5?', 'Yes, 5 is fine.').length, 0)
  // Written out in the message, it's known. That one there is written out is no reason to let any other through.
  for (const [there, answer] of [
    ['It’s half past three', '3:30 is fine.'],
    ['A quarter to four?', '3:45 is good.'],
    ['It’s two hundred and fifty', '250 works.'],
    ['Twenty-five of us, or 5 million', 'So 25, or 5000000.'],
    ['Half of it now', '50% is fine.'],
  ] as const)
    assert.deepEqual(numbersMadeUp(there, answer), [], answer)
  assert.deepEqual(numbersMadeUp('Twenty people came to the half-day talk', 'It costs $1450 on the 7th.'), [
    '1450',
    '7',
  ])
})

test('the usual ways to ask, to pick and to say it aloud', () => {
  for (const said of ['What should I say?', 'What can I answer her?', 'Help me answer this message'])
    assert.ok(asksForAnswers(said), said)
  for (const said of ['What should I say to the bank about my card?', 'Say hello to Maya'])
    assert.ok(!asksForAnswers(said), said)
  const offered = [{ says: 'On Friday.' }, { says: 'Not yet, sorry.' }]
  assert.deepEqual(
    ['The second one', 'Number 1', 'not yet sorry', 'The third one', 'Friday is fine'].map((said) =>
      whichOffered(said, offered),
    ),
    [1, 0, 1, undefined, undefined],
  )
  assert.equal(toSay('**Hi** 🎉 Maya!\n- one'), 'Hi Maya!\none')
})
/** The gap in it, filled. */
const whole = (its: string, said: string) => into(said, its)
test('a word that stands there already isn’t said twice', () => {
  assert.equal(whole('Can we say [what time?]?', 'At two.'), 'Can we say two?')
  assert.equal(whole('I’m there until [what time?].', 'At six.'), 'I’m there until six.')
  assert.equal(whole('Can we meet on [which day?]?', 'On Friday.'), 'Can we meet on Friday?')
  assert.equal(whole('Can we meet [what time?]?', 'At two.'), 'Can we meet at two?')
})
