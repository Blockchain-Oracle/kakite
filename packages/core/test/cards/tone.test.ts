import assert from 'node:assert/strict'
import { test } from 'node:test'
import { canBeShorter, soundsCold, wayAsked, wayBefore, waysFor, wrongIn, type Said } from '../../src/cards/tone.ts'

const COLD = 'I can’t on Saturday. I have to work.',
  WARM = 'Thank you for asking! I’m sorry, I can’t on Saturday. I have to work.',
  SHORT = 'Thank you! I’m sorry, I can’t on Saturday.'
const ways: Said[] = [
  { way: 'yours', words: COLD },
  { way: 'warmer', words: WARM },
  { way: 'shorter', words: SHORT },
]

test('a no without a kind word sounds cold, and anything else doesn’t', () => {
  for (const words of [
    COLD,
    'No.',
    'I can’t come.',
    'That’s too late for me.',
    'I’m busy on Friday.',
    'I need the papers by Monday.',
    'You have to bring your own chair.',
    'I don’t want to talk about it.',
  ])
    assert.equal(soundsCold(words), true, words)
  for (const words of [
    WARM,
    'Yes.',
    'I’ll come at seven.',
    'Yes, one o’clock is good. See you there!',
    'Sorry, I can’t.',
    'No problem.',
    'I can’t wait to see you.',
    'I can’t on Saturday ❤️',
    'Please don’t bring anything.',
    'No puedo ir el sábado.',
    `Hi Sam, ${'the report isn’t ready and I have to check it again. '.repeat(8)}`,
  ])
    assert.equal(soundsCold(words), false, words)
})
test('each way stands there once, and the arrow goes one step back', () => {
  assert.deepEqual(waysFor(COLD), ['warmer', 'shorter'])
  assert.deepEqual(waysFor('I can’t come.'), ['warmer'])
  assert.deepEqual(waysFor('I’ll come at seven. I’ll bring bread.'), [])
  assert.deepEqual(waysFor(WARM, ways), ['shorter'])
  assert.deepEqual(waysFor(SHORT, ways), [])
  // Back at their own, both are there again.
  assert.deepEqual(waysFor(COLD, ways), ['warmer', 'shorter'])
  assert.equal(wayBefore(SHORT, ways)?.words, WARM)
  assert.equal(wayBefore(WARM, ways)?.words, COLD)
  assert.equal(wayBefore(COLD, ways), undefined)
  // Typed meanwhile: that's theirs, and none of these.
  assert.equal(wayBefore('I’ll come.', ways), undefined)
  assert.equal(canBeShorter('I can’t on Saturday.'), false)
})
test('signed, only the whole wish counts', () => {
  for (const said of [
    'Warmer.',
    'Make it kinder, please.',
    'A bit friendlier.',
    'No, nicer.',
    'It sounds too cold.',
    'Too rude.',
  ])
    assert.equal(wayAsked(said), 'warmer', said)
  for (const said of ['Shorter.', 'Make it shorter.', 'Can you make it a little shorter?', 'Too long.'])
    assert.equal(wayAsked(said), 'shorter', said)
  for (const said of ['My own words.', 'Undo.', 'Back to my own words, please.'])
    assert.equal(wayAsked(said), 'back', said)
  for (const said of [
    'Tell Maya to wear something warmer.',
    'Shorter and in Spanish.',
    'It is cold here.',
    'No.',
    'Send it.',
  ])
    assert.equal(wayAsked(said), undefined, said)
})
const es = (now: string) => wrongIn({ was: 'No puedo el sábado a las 7.', now, way: 'warmer', isEnglish: false })
test('other words may be kinder, and never say something else', () => {
  const wrong = (now: string, way: 'warmer' | 'shorter' = 'warmer', was = COLD) => wrongIn({ was, now, way })
  assert.deepEqual(wrong(WARM), [])
  assert.deepEqual(wrong('I can’t on Saturday.', 'shorter'), [])
  assert.deepEqual(wrong(SHORT, 'shorter', WARM), [])
  // A no that became a maybe, a promise, another day, and a no that's gone.
  for (const now of [
    'Thank you for asking! I’m sorry, I might not make it on Saturday. I have to work.',
    'Thank you! I can’t on Saturday, I have to work. Another time!',
    'Thank you! I can’t on Saturday, I have to work. I’d love to come on Sunday.',
    'Thank you for asking! I’m sorry, I have to work on Saturday.',
    'Thank you for asking! I’ll be there on Saturday. I have to work.',
    'Thank you, Daniel! I’m sorry, I can’t on Saturday. I have to work.',
  ])
    assert.notDeepEqual(wrong(now), [], now)
  assert.notDeepEqual(wrong('I have to work on Saturday.', 'shorter'), [])
  assert.notDeepEqual(wrong(`${COLD} Bye.`, 'shorter'), [])
  // What they answer may be named.
  assert.deepEqual(
    wrongIn({
      was: 'I can’t come.',
      now: 'Thank you! I’m sorry, I can’t come on Saturday.',
      way: 'warmer',
      asked: 'Are you free on Saturday?',
    }),
    [],
  )
  // In another language only the numbers and the "not" can be looked at.
  assert.deepEqual(es('¡Gracias! Lo siento, no puedo el sábado a las 7.'), [])
  assert.notDeepEqual(es('¡Gracias! Puedo el sábado a las 7.'), [])
  assert.notDeepEqual(es('¡Gracias! No puedo el sábado a las 8.'), [])
})
