// "Remind Sam?" comes once, after two days, and never when Sam did answer.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { awaitsAnswer, cameOfIt, isStale, isToLookFor, mayRemind, saysHowLong } from '../../src/inbox/awaits.ts'
import type { Message } from '../../src/inbox/thread.ts'

const zone = 'Europe/London',
  /** A Monday. */ WENT = Date.parse('2027-01-04T10:00:00Z'),
  HOUR = 3_600_000,
  DAY = 24 * HOUR,
  SAM = { name: 'Sam Bello', address: 'sam@example.com' }
const said = (by: 'me' | 'sam' | 'machine', afterMs: number, words = 'Hello'): Message => ({
  id: `${by}-${afterMs}`,
  by: by === 'me' ? { name: 'Ola' } : SAM,
  at: new Date(WENT + afterMs).toISOString(),
  words,
  ...(by === 'me' && { isMine: true as const }),
  ...(by === 'machine' && { isMachine: true as const }),
})

test('only a question to one person waits for an answer', () => {
  const words = 'Dinner at mine? Can you come?'
  assert.equal(awaitsAnswer({ to: [SAM], words, logo: 'gmail' }), true)
  assert.equal(awaitsAnswer({ to: [SAM], words, logo: 'slack' }), true)
  assert.equal(awaitsAnswer({ to: [SAM], words: 'I’ll be there.', logo: 'gmail' }), false)
  assert.equal(awaitsAnswer({ to: [SAM, SAM], words, logo: 'gmail' }), false)
  assert.equal(awaitsAnswer({ to: [SAM], words, logo: 'notion' }), false, 'nobody can look there')
  assert.equal(awaitsAnswer({ to: [{ name: 'Shop', address: 'no-reply@example.com' }], words, logo: 'gmail' }), false)
})

test('what came of it is whatever stands after it in that conversation', () => {
  assert.equal(cameOfIt([said('sam', -DAY), said('me', -900)], WENT), undefined)
  // That app's clock can be a little ahead of ours.
  assert.equal(cameOfIt([said('me', 4_000)], WENT), undefined)
  assert.deepEqual(cameOfIt([said('me', 0), said('sam', 20_000)], WENT), {
    is: 'answer',
    last: 'sam-20000',
    when: new Date(WENT + 20_000).toISOString(),
  })
  assert.equal(cameOfIt([said('me', 0), said('sam', DAY), said('me', DAY + HOUR)], WENT)?.is, 'answer')
  assert.equal(
    cameOfIt([said('me', 0), said('machine', HOUR)], WENT),
    undefined,
    '“I’m away until Monday” is no answer',
  )
  assert.equal(cameOfIt([said('me', 0), said('me', DAY)], WENT)?.is, 'more', 'they’ve reminded them themselves')
  assert.equal(cameOfIt([said('sam', DAY)], WENT)?.is, 'answer', 'the question isn’t shown there any more')
  assert.equal(cameOfIt([said('sam', -DAY)], WENT), undefined)
})

test('it’s looked for after two days, and not again right away', () => {
  assert.equal(isToLookFor(WENT, undefined, WENT + DAY), false)
  assert.equal(isToLookFor(WENT, undefined, WENT + 2 * DAY), true)
  const late = new Date(WENT + 2 * DAY).toISOString()
  assert.equal(isToLookFor(WENT, late, WENT + 2 * DAY + HOUR), false)
  assert.equal(isToLookFor(WENT, late, WENT + 3 * DAY), true)
  assert.equal(isStale(WENT, WENT + 13 * DAY), false)
  assert.equal(isStale(WENT, WENT + 15 * DAY), true)
})

test('nobody is reminded of something that’s over', () => {
  const now = WENT + 2 * DAY + HOUR,
    may = (words: string, more: { about?: string; late?: number } = {}) =>
      mayRemind(
        {
          words,
          about: more.about,
          stoodAt: new Date(WENT).toISOString(),
          awaits: { at: 'a', thread: 't', late: new Date(now - (more.late ?? HOUR)).toISOString() },
        },
        { now, zone },
      )
  for (const words of [
    'Dinner at mine? Which evening can you come?',
    'Can you come on Sunday?',
    'Can we have lunch on Tuesday at one, Thursday at half past twelve or Friday at one?',
    'Can you send me the pictures from Sunday?',
    'Can you send it by Tuesday?',
    'Do you have five minutes for me?',
  ])
    assert.equal(may(words), true, words)
  for (const words of [
    'Lunch tomorrow?',
    'Are you free tonight?',
    'Can you call me at four?',
    'Coffee on Tuesday at ten?',
  ])
    assert.equal(may(words), false, words)
  assert.equal(may('Does one o’clock work?', { about: 'Lunch on Tuesday' }), false)
  assert.equal(may('Which evening can you come?', { late: 4 * HOUR }), false, 'looked too long ago')
  assert.equal(mayRemind({ words: 'Can you come?', stoodAt: new Date(WENT).toISOString() }, { now, zone }), false)
})

test('it says for how long already', () => {
  const at = new Date(WENT).toISOString()
  assert.equal(saysHowLong(at, WENT + 2 * DAY + HOUR), 'Two days without an answer')
  assert.equal(saysHowLong(at, WENT + 5 * DAY), 'Five days without an answer')
})
