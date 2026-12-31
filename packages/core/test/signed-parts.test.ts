// What was signed is never lost: words where the line brought some, and a film of the rest, in the order it was signed.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Clip } from '../src/signing/film.ts'
import { allWordsOf, restOf, wordsIn, type Part, type Sentence } from '../src/signing/signed-parts.ts'

const film = {
  stop: () => {},
  clip: async (from: number, to: number) => ({ id: `${from}-${to}`, seconds: (to - from) / 1_000 }) as Clip,
}
const part = (...sentences: Sentence[]): Part => ({ film, sentences })
const said = (from: number, words?: string): Sentence => ({ from, to: from + 1_000, ...(words && { words }) })
const names = (all: (string | Clip)[]) => all.map((one) => (typeof one === 'string' ? one : one.id))

test('every sentence came: they’re the words, and there’s no film', async () => {
  const its = part(said(0, 'Hi Mom.'), said(2_000, 'I’ll be late.'))
  assert.equal(await allWordsOf(its), 'Hi Mom. I’ll be late.')
  assert.equal(wordsIn([its]), 'Hi Mom. I’ll be late.')
  assert.deepEqual(await restOf(its), ['Hi Mom.', 'I’ll be late.'])
})

test('one didn’t come: nobody is told it’s all of it, and the film of it stands in its place', async () => {
  const its = part(said(0, 'Hi Mom.'), said(2_000), said(4_000, 'See you.'))
  assert.equal(await allWordsOf(its), undefined)
  assert.deepEqual(names(await restOf(its)), ['Hi Mom.', '2000-3000', 'See you.'])
})

test('two after each other didn’t come: they’re one film, so they’re read together', async () => {
  assert.deepEqual(names(await restOf(part(said(0), said(2_000), said(4_000, 'See you.')))), ['0-3000', 'See you.'])
})
