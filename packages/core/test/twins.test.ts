import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LINK } from '../src/link/numbers.ts'
import type { FarHearing } from '../src/link/says.ts'
import { onlyOnce } from '../src/link/twins.ts'

/** What stands there in the end. Both phones write along while it's said, and each finishes it. */
async function heard(all: readonly (readonly [who: string, words: string, loud: number])[], at = 1_000) {
  const there = new Map<string, FarHearing>(),
    twins = onlyOnce((who, it) => {
      const id = `${who} ${it.id}`
      if (it.words) there.set(id, it)
      else there.delete(id)
    })
  for (const isFinal of [false, true])
    for (const [who, words, loud] of all)
      twins.take(
        who,
        { id: '1', words: isFinal ? words : words.split(' ').slice(0, 4).join(' '), isFinal, loud },
        false,
        isFinal ? at + 1_500 : at,
      )
  await new Promise((done) => {
    setTimeout(done, LINK.twinWaitsMs + 60)
  })
  twins.close()
  return [...there].map(([id, it]) => ({
    who: id.split(' ')[0],
    words: it.words,
    unsure: (it.unsure ?? []).map(({ word }) => word),
  }))
}

test('one sentence that two phones on a table heard stands there once, as the nearer one heard it', async () => {
  const both = [
    ['far', 'We are out of oat mill today', 0.1],
    ['near', 'We are out of oat milk today', 0.4],
  ] as const
  for (const order of [both, both.toReversed()])
    assert.deepEqual(await heard(order), [{ who: 'near', words: 'We are out of oat milk today', unsure: [] }])
})
test('where the two don’t agree about a "not", it says so', async () => {
  const [one, ...more] = await heard([
    ['near', 'Your appointment is on Tuesday', 0.4],
    ['far', "Your appointment isn't on Tuesday", 0.1],
  ])
  assert.equal(more.length, 0)
  assert.ok(one!.unsure.length > 0, JSON.stringify(one))
})
test('a small "not", and a number that is ten times as much, are said too', async () => {
  for (const [near, far, word] of [
    ['I will go there', 'I will not go there', 'will'],
    ['I will not go there', 'I will go there', 'not'],
    ['It is 15 dollars please', 'It is 150 dollars please', '15'],
  ] as const) {
    const [one, ...more] = await heard([
      ['near', near, 0.4],
      ['far', far, 0.1],
    ])
    assert.deepEqual([one!.words, one!.unsure, more.length], [near, [word], 0])
  }
})
test('a "no" isn’t lost because somebody nearer is still saying "yes"', async () => {
  const there = new Map<string, string>(),
    twins = onlyOnce((who, it) => {
      if (it.words) there.set(who, it.words)
      else there.delete(who)
    }),
    at = performance.now()
  twins.take('b', { id: '1', words: 'yes', isFinal: false, loud: 0.4 }, false, at)
  twins.take('a', { id: '1', words: 'no', isFinal: true, loud: 0.1 }, false, at + 50)
  await new Promise((done) => {
    setTimeout(done, LINK.twinWaitsMs + 60)
  })
  twins.take('b', { id: '1', words: 'yes', isFinal: true, loud: 0.4 }, false)
  await new Promise((done) => {
    setTimeout(done, LINK.twinWaitsMs * 2 + 60)
  })
  twins.close()
  assert.deepEqual([...there].toSorted(), [
    ['a', 'no'],
    ['b', 'yes'],
  ])
})
test('two people who say different things at once both stay', async () => {
  assert.equal(
    (
      await heard([
        ['a', 'I think we should take the red one', 0.3],
        ['b', 'When does the last train leave', 0.3],
      ])
    ).length,
    2,
  )
})
