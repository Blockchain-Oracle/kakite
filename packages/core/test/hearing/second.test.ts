// Rules 19 and 52: whatever they speak is heard by itself, and nobody is asked for a language. Only a sentence that isn't English goes out, and nothing else does.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { EarOptions, Hearing } from '../../src/hearing/ear.ts'
import { RATE } from '../../src/hearing/heights.ts'
import { SECOND } from '../../src/hearing/numbers.ts'
import { withSecond, type HeardAgain, type Talked } from '../../src/hearing/second.ts'
import { secondsIn } from '../../src/hearing/wav.ts'
import { passes } from '../clock.ts'

const PIECE_MS = 100
type Answer = HeardAgain | 'never' | 'breaks'

function pretendEar({ answers = [], isOther = false }: { answers?: Answer[]; isOther?: boolean } = {}) {
  const out: Hearing[] = [],
    asked: { seconds: number }[] = [],
    gives: ((is: HeardAgain) => void)[] = []
  let first: EarOptions | undefined,
    take: ((sound: Float32Array) => void) | undefined,
    talked: Talked | undefined,
    isSoundOn = false
  const ear = withSecond(
    (options) => {
      first = options
      return { lateMs: 0, again() {}, close() {} }
    },
    {
      again: (sound) => {
        asked.push({ seconds: secondsIn(sound.size, RATE) })
        const answer = answers[asked.length - 1]
        if (answer === 'breaks') return Promise.reject(new Error('no internet'))
        if (answer && answer !== 'never') return Promise.resolve(answer)
        return new Promise((done) => gives.push(done))
      },
      talked: () => talked,
      isOther: () => isOther,
    },
  )({
    track: undefined,
    hears: (it) => void out.push(it),
    sound() {},
    lost() {},
    back() {},
    gives: (takes) => {
      take = takes
      isSoundOn = true
      return () => {
        isSoundOn = false
      }
    },
  })
  return {
    ear,
    out,
    asked,
    answer: (at: number, is: HeardAgain) => gives[at]!(is),
    finals: () => out.filter((one) => one.isFinal),
    isSoundOn: () => isSoundOn,
    hears: (id: string, words: string, isFinal = true, more: Partial<Hearing> = {}) =>
      first!.hears({ id, words, isFinal, ...more }),
    /** Somebody talks, or nobody does. */
    async sounds(ms: number, loud = 0.3) {
      for (let at = 0; at < ms; at += PIECE_MS) {
        await passes(PIECE_MS)
        take?.(new Float32Array((RATE * PIECE_MS) / 1_000).fill(loud))
      }
    },
    /** As far as the voices are told apart. */
    talked: (is: Talked | undefined) => {
      talked = is
    },
  }
}
const SPANISH = { words: 'Necesito un día más.', language: 'es' }

test('English is never sent anywhere, also when it isn’t sure of two words, or says only “Yes please”', async () => {
  const { hears, finals, asked, sounds } = pretendEar()
  await sounds(2_000)
  hears('a', 'I can come at four', false)
  hears('a', 'I can come at four tomorrow.', true, { sure: 0.9 })
  hears('b', 'Sí claro.', true, { sure: 0.2 })
  assert.deepEqual(
    finals().map(({ words }) => words),
    ['I can come at four tomorrow.', 'Sí claro.'],
  )
  assert.equal(asked.length, 0)
})

test('another language is only a guess until it’s heard again, and then it’s their words', async () => {
  const { hears, out, asked, sounds } = pretendEar({ answers: [SPANISH] })
  await sounds(3_000, 0.001)
  await sounds(2_000)
  hears('a', 'necesito on dia mas para', false)
  assert.equal(out.at(-1)!.isGuess, true)
  hears('a', 'necesito on dia mas para', true, { sure: 0.4 })
  await passes(10)
  assert.deepEqual(out.at(-1), { id: 'a', ...SPANISH, isFinal: true })
  // Only that sentence, and a little of the quiet before it.
  assert.ok(asked[0]!.seconds > 1.9 && asked[0]!.seconds < 2.6, `${asked[0]!.seconds}`)
})

test('English with an accent is heard again and stays English, without a word about a language', async () => {
  const { hears, out, sounds } = pretendEar({ answers: [{ words: 'I want to go home now.', language: 'en' }] })
  await sounds(2_000)
  hears('a', 'I won to go hum now', true, { sure: 0.3 })
  await passes(10)
  assert.deepEqual(out.at(-1), { id: 'a', words: 'I want to go home now.', isFinal: true })
})

test('what comes after it waits for it, and comes out behind it', async () => {
  const { hears, finals, answer, sounds } = pretendEar()
  await sounds(2_000)
  hears('a', 'necesito on dia mas para', true, { sure: 0.4 })
  await sounds(1_000)
  hears('b', 'What did she say to you?', true, { sure: 0.9 })
  assert.equal(finals().length, 0)
  answer(0, SPANISH)
  await passes(10)
  assert.deepEqual(
    finals().map(({ id }) => id),
    ['a', 'b'],
  )
})

test('when nobody can hear it again, what was written down stays as a guess, and nothing waits for ever', async () => {
  for (const answer of ['breaks', 'never', { words: '' }] satisfies Answer[]) {
    const { hears, finals, sounds } = pretendEar({ answers: [answer] })
    await sounds(2_000)
    hears('a', 'necesito on dia mas para', true, { sure: 0.4 })
    await passes(SECOND.waitsMs + 20)
    assert.deepEqual(
      finals().map(({ words, isGuess }) => [words, isGuess]),
      [['necesito on dia mas para', true]],
    )
  }
  // It reads like English, and it only wasn't sure. Nobody said it's something else.
  const { hears, finals, sounds } = pretendEar({ answers: ['breaks'] })
  await sounds(2_000)
  hears('a', 'I want to go home now', true, { sure: 0.3 })
  await passes(10)
  assert.equal(finals()[0]!.isGuess, undefined)
})

test('after another language a short answer is heard again too, and after English it isn’t any more', async () => {
  const { hears, asked, sounds } = pretendEar({
    answers: [SPANISH, { words: 'Sí, claro.', language: 'es' }, { words: 'Thank you.', language: 'en' }],
  })
  await sounds(2_000)
  hears('a', 'necesito on dia mas para', true, { sure: 0.4 })
  await sounds(1_000)
  hears('b', 'see clara')
  await sounds(1_000)
  hears('c', 'Thank you')
  await sounds(1_000)
  hears('d', 'Bye')
  assert.equal(asked.length, 3)
})
test('whose browser is set to Spanish is heard again from the first word on', async () => {
  const { hears, out, sounds } = pretendEar({ isOther: true, answers: [{ words: 'Hola.', language: 'es' }] })
  await sounds(1_000)
  hears('a', 'Ola')
  await passes(10)
  assert.equal(out.at(-1)!.words, 'Hola.')
})

test('somebody talked and not one word came: that’s heard again. A sound that was no sentence leaves nothing behind', async () => {
  const { finals, out, asked, sounds, talked } = pretendEar({ answers: [SPANISH, { words: '' }] })
  await sounds(3_000)
  const now = performance.now()
  talked({ from: now - 3_000, to: now, quietMs: 0 })
  await sounds(200, 0.001)
  assert.equal(asked.length, 0)
  talked({ from: now - 3_000, to: now, quietMs: SECOND.unwrittenMs })
  await sounds(100, 0.001)
  talked(undefined)
  await passes(10)
  assert.equal(finals()[0]!.language, 'es')
  await sounds(3_000)
  const then = performance.now()
  talked({ from: then - 3_000, to: then, quietMs: SECOND.unwrittenMs })
  await sounds(100, 0.001)
  talked(undefined)
  await passes(10)
  assert.equal(asked.length, 2)
  assert.equal(out.length, 1)
})
test('a cough or one word that wasn’t written down isn’t sent', async () => {
  const { asked, sounds, talked } = pretendEar()
  await sounds(1_000)
  const now = performance.now()
  talked({ from: now - SECOND.leastMs + 300, to: now, quietMs: SECOND.unwrittenMs })
  await sounds(300, 0.001)
  assert.equal(asked.length, 0)
})

test('somebody who doesn’t stop is heard in pieces, cut where it’s quiet, and no word comes twice', async () => {
  const { hears, finals, asked, sounds } = pretendEar({
    answers: [
      { words: 'Uno dos tres.', language: 'es' },
      { words: 'Cuatro cinco.', language: 'es' },
    ],
  })
  await sounds(SECOND.mostMs - 1_000)
  hears('a', 'oono doss trace quatro', false)
  await sounds(200, 0.001)
  await sounds(1_500)
  hears('a', 'oono doss trace quatro sinko', false)
  await sounds(1_500)
  hears('a', 'oono doss trace quatro sinko say ease see et they', true, { sure: 0.3 })
  await passes(10)
  assert.deepEqual(
    finals().map(({ id, words }) => [id, words]),
    [
      ['a', 'Uno dos tres.'],
      ['a+1', 'Cuatro cinco.'],
    ],
  )
  const all = asked.reduce((sum, { seconds }) => sum + seconds, 0)
  assert.ok(Math.abs(asked[0]!.seconds - (SECOND.mostMs - 800) / 1_000) < 0.3, `${asked[0]!.seconds}`)
  assert.ok(Math.abs(all - (SECOND.mostMs + 2_200) / 1_000) < 0.4, `${all}`)
})

test('closed, it listens to nothing any more, and an answer that comes late says nothing', async () => {
  const { ear, hears, finals, answer, sounds, isSoundOn } = pretendEar()
  await sounds(2_000)
  hears('a', 'necesito on dia mas para', true, { sure: 0.4 })
  ear.close()
  answer(0, SPANISH)
  await passes(10)
  assert.equal(finals().length, 0)
  assert.equal(isSoundOn(), false)
})
