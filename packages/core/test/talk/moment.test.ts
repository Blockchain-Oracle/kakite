// Rule 3: in a meeting they hear "One moment, please." when your hands begin, and nothing else that isn't yours.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { passes } from '../clock.ts'
import { pretendTalk } from '../pretend-talk.ts'

const MOMENT = 'One moment, please.'

test('they hear it once, and then they wait for you', async () => {
  const { talk, said, ends, hears } = pretendTalk()
  talk.open()
  await passes(5)
  hears('1', 'When can you finish the design?')
  await passes(5)
  talk.hands('up')
  talk.oneMoment()
  await passes(5)
  assert.deepEqual(
    said.map(({ words }) => words),
    [MOMENT],
  )
  assert.equal(talk.now.moment, 'saying')
  await ends()
  assert.equal(talk.now.moment, 'said')
  // It isn't yours, so it's nowhere in what was said.
  assert.ok(!talk.now.lines.some(({ words }) => words === MOMENT))
  // Your hands rest, and go up again. They still wait.
  talk.hands('down')
  assert.equal(talk.now.moment, undefined)
  talk.hands('up')
  talk.oneMoment()
  await passes(5)
  assert.equal(said.length, 1)
  assert.equal(talk.now.moment, 'said')
  talk.end()
})
test('somebody said something again, so they hear it again', async () => {
  const { talk, said, ends, hears } = pretendTalk()
  talk.open()
  await passes(5)
  for (const [id, words] of [
    ['1', 'When can you finish the design?'],
    ['2', 'Do you want me to help you?'],
  ] as const) {
    hears(id, words)
    await passes(5)
    talk.hands('up')
    talk.oneMoment()
    await passes(5)
    await ends()
    talk.hands('down')
  }
  assert.equal(said.length, 2)
  talk.end()
})
test('it never cuts in, and when your hands are down by then, nobody hears it', async () => {
  const { talk, said, hears } = pretendTalk()
  talk.open()
  await passes(5)
  hears('1', 'And then we thought', false)
  talk.hands('up')
  talk.oneMoment()
  await passes(500)
  assert.equal(said.length, 0)
  talk.hands('down')
  hears('1', 'And then we thought about Friday.')
  await passes(500)
  assert.equal(said.length, 0)
  talk.end()
})
