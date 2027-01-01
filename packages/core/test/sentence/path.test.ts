// One path for every sentence. Each test carries the number of its rule in the plan. The clock is handed in, and nothing sleeps.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { ToDo } from '../../src/deeds/deed.ts'
import { DEED_NAMES, DEEDS, deedOf, madeBy, shapeOf } from '../../src/deeds/index.ts'
import { slotsIn } from '../../src/sentence/order-in.ts'
import { path } from '../../src/sentence/path.ts'
import { AT, mac, SENTENCES } from './sentences.ts'

const isIn = (want: unknown, got: unknown): boolean =>
  want && typeof want === 'object'
    ? Object.entries(want).every(([key, its]) => isIn(its, (got as Record<string, unknown> | undefined)?.[key]))
    : got === want
for (const [group, lines] of Object.entries(SENTENCES))
  test(`rules 10 to 14: ${group}`, () => {
    const wrong = lines.flatMap(([words, [is, more = {}], here, to = 'kakite']) => {
      const got = path({ words, to }, { ...mac, ...here })
      return got.is === is && isIn(more, got) ? [] : [`“${words}” became ${JSON.stringify(got)}`]
    })
    assert.deepEqual(wrong, [])
  })

test('rule 78: whatever is for people is never done, not one sentence of all of them', () => {
  for (const [words, , here] of Object.values(SENTENCES).flat())
    for (const isHeard of [true, false])
      assert.equal(path({ words, to: 'people' }, { ...mac, ...here, isHeard }).is, isHeard ? 'said' : 'stands', words)
})
test('rule 7: when it isn’t known which apps are here, none is guessed', () => {
  assert.equal(path({ words: 'Open Discord', to: 'kakite' }, { ...mac, apps: 'unknown' }).is, 'ai')
  assert.equal(path({ words: 'Louder', to: 'kakite' }, { ...mac, apps: 'unknown' }).is, 'deed')
})

test('rule 69: every hole in a sentence, and every fixed word, is something the deed takes', () => {
  for (const name of DEED_NAMES)
    for (const { words, with: fixed = {} } of deedOf(name).said ?? []) {
      const keys = [...words.flatMap((one) => slotsIn(one).map(({ key }) => key)), ...Object.keys(fixed)]
      for (const key of keys) assert.ok(Object.hasOwn(DEEDS[name].takes.shape, key), `${name}: ${key}`)
    }
})
test('rule 69: the AI is told the same entry, and every one of them says what it is', () => {
  for (const name of DEED_NAMES) {
    const { tells, ...shape } = shapeOf(name)
    assert.ok(tells.length > 10, name)
    assert.equal((shape as { type?: string }).type, 'object', name)
  }
})
test('rule 54: a timer, an alarm and a reminder become things of yours, and nothing in them has to run to be kept', () => {
  const at = { now: AT, zone: mac.zone },
    make = ({ deed, with: what }: ToDo) => madeBy(deed as 'timer', what, at)
  const timer = make({ deed: 'timer', with: { seconds: 180, name: 'pasta' } }),
    alarm = make({ deed: 'alarm', with: { at: '2027-01-01T07:00:00Z' } }),
    reminder = make({ deed: 'reminder', with: { what: 'Call Mum', at: '2026-12-31T17:00:00Z' } })
  assert.deepEqual(
    [timer, alarm, reminder].map((one) => [one?.kind, one?.words]),
    [
      ['timer', 'pasta'],
      ['alarm', ''],
      ['reminder', 'Call Mum'],
    ],
  )
  assert.deepEqual(structuredClone(timer), timer)
  assert.equal(make({ deed: 'open', with: { what: 'Discord' } }), undefined)
})
