// Whoever runs Kakite hears in time that something runs out or broke, once, and only when the letter really went out.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { itBroke } from '../src/broke.ts'
import { stepOf, tellBeforeItRunsOut, type Left } from '../src/running-out.ts'
import { tellTroubles, type Letter } from '../src/tell.ts'
import './setup.ts'

const HOUR = 3_600
const signing = (left: number, days: number | null = null): Left[] => [
  { what: 'signing', name: 'Signing', left: left * HOUR, of: 10 * HOUR, days, counts: 'seconds' },
]
function box() {
  const all: Letter[] = []
  let works = true
  return {
    all,
    breaks: (is = true) => {
      works = !is
    },
    send: async (one: Letter) => {
      if (!works) throw new Error('no emails right now')
      all.push(one)
    },
  }
}

test('half, two days, gone: each is told once, and it starts anew when there’s more again', async () => {
  const { all, send } = box(),
    look = async (left: number, days?: number | null) => {
      await tellBeforeItRunsOut(send, signing(left, days))
      return all.length
    }
  assert.deepEqual(
    [await look(6), await look(5), await look(4), await look(2, 2), await look(1, 5), await look(0), await look(0)],
    [0, 1, 1, 2, 2, 3, 3],
  )
  assert.deepEqual(
    all.map(({ subject }) => subject),
    ['Kakite: half of Signing is used', 'Kakite: Signing is nearly used up', 'Kakite: Signing is used up'],
  )
  assert.deepEqual([await look(9), await look(4)], [3, 4])
})
test('when a service doesn’t answer for a moment, the same isn’t told again', async () => {
  const { all, send } = box(),
    look = (left: number, isGuess = false) =>
      tellBeforeItRunsOut(
        send,
        signing(left).map((one) => ({ ...one, ...(isGuess && { isGuess: true as const }) })),
      )
  await look(0)
  await look(8, true)
  await look(0)
  assert.equal(all.length, 1)
  await look(8)
  await look(0)
  assert.equal(all.length, 2)
})
test('a service that only says what’s left has no half', () => {
  assert.equal(stepOf({ left: 3, days: null }), undefined)
  assert.equal(stepOf({ left: 3, days: 1 }), 'soon')
  assert.equal(stepOf({ left: 0, days: null }), 'gone')
})
test('what couldn’t be sent isn’t marked as told', async () => {
  const { all, breaks, send } = box()
  breaks()
  await itBroke('composio', 'key not given back')
  await assert.rejects(tellTroubles(send))
  await assert.rejects(tellBeforeItRunsOut(send, signing(4)))
  breaks(false)
  await tellTroubles(send)
  await tellBeforeItRunsOut(send, signing(4))
  assert.equal(all.length, 2)
  assert.match(all[0]!.words, /Composio: key not given back/)
})
test('many troubles are one letter, and the same one isn’t told again the same day', async () => {
  const { all, send } = box()
  for (const code of ['one', 'two', 'two']) await itBroke('openai', code)
  await itBroke('kakite', 'three')
  await Promise.all([tellTroubles(send), tellTroubles(send)])
  await itBroke('openai', 'one')
  await tellTroubles(send)
  assert.equal(all.length, 1)
  assert.match(all[0]!.words, /OpenAI: two \(2 times\)/)
})
