// One path for every sentence. Each test carries the number of its rule in the plan. The clock is handed in, and nothing sleeps.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { ToDo } from '../../src/deeds/deed.ts'
import { DEED_NAMES, DEEDS, deedOf, madeBy, shapeOf } from '../../src/deeds/index.ts'
import { holesIn, slotsIn } from '../../src/sentence/order-in.ts'
import { canBeForIt, passesOn } from '../../src/sentence/an-order.ts'
import { canBeName } from '../../src/sentence/name-for.ts'
import { path } from '../../src/sentence/path.ts'
import { SECRETS } from './secrets.ts'
import { TO_ANSWER } from './to-answer.ts'
import { FILLS_IN } from './fill-in.ts'
import { FINDS_FILES } from './to-find.ts'
import { LETTERS } from './the-letter.ts'
import { AT, mac, SENTENCES } from './sentences.ts'

const ALL = { ...SENTENCES, ...SECRETS, ...TO_ANSWER, ...FILLS_IN, ...FINDS_FILES, ...LETTERS }

const isIn = (want: unknown, got: unknown): boolean =>
  want && typeof want === 'object'
    ? Object.entries(want).every(([key, its]) => isIn(its, (got as Record<string, unknown> | undefined)?.[key]))
    : got === want
for (const [group, lines] of Object.entries(ALL))
  test(`rules 10 to 14: ${group}`, () => {
    const wrong = lines.flatMap(([words, [is, more = {}], here, to = 'kakite']) => {
      const got = path({ words, to }, { ...mac, ...here })
      return got.is === is && isIn(more, got) ? [] : [`“${words}” became ${JSON.stringify(got)}`]
    })
    assert.deepEqual(wrong, [])
  })

test('rule 78: whatever is for people is never done, not one sentence of all of them', () => {
  for (const [words, , here] of Object.values(ALL).flat())
    for (const isHeard of [true, false])
      assert.equal(path({ words, to: 'people' }, { ...mac, ...here, isHeard }).is, isHeard ? 'said' : 'stands', words)
})
test('rule 7: when it isn’t known which apps are here, none is guessed', () => {
  assert.equal(path({ words: 'Open Discord', to: 'kakite' }, { ...mac, apps: 'unknown' }).is, 'ai')
  assert.equal(path({ words: 'Louder', to: 'kakite' }, { ...mac, apps: 'unknown' }).is, 'deed')
})

test('rule 69: every hole in a sentence, and every fixed word, is something the deed takes', () => {
  for (const name of DEED_NAMES)
    for (const { words, with: fixed = {}, fills } of deedOf(name).said ?? []) {
      const keys = [
        ...words.flatMap((one) => slotsIn(holesIn(one, fills)).map(({ key }) => key)),
        ...Object.keys(fixed),
      ]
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
test('rule 14: a name they teach it means nothing else yet, so “Stop” and “Yes” stay what they are', () => {
  for (const name of ['Good morning', 'Pasta', 'Work', 'Running late', 'Movie night'])
    assert.ok(canBeName(name, mac), name)
  for (const name of [
    'Stop',
    'Yes',
    'No',
    'Send',
    'Undo',
    'Again',

    'Open Slack',
    'Louder',
    'Shorter',
    'Call an ambulance',
  ])
    assert.ok(!canBeName(name, mac), name)
})
test('what they taught is kept with its name, as they said it', () => {
  const its = madeBy('teach', { name: '“good morning”', does: 'Open Slack.' }, { now: AT, zone: mac.zone })
  assert.deepEqual([its?.kind, its?.words, its?.body], ['trick', 'Open Slack.', { name: 'Good morning' }])
})

test('written into a chat, it can still have been for Kakite: then “Do it instead” stands beside it', () => {
  const forIt = [
      'Make a birthday card for my mom.',
      'Find my flight.',
      'Remind me to call Maya.',
      'Put dinner in my calendar.',
      'Translate this letter.',
    ],
    forThem = [
      'Find me there.',
      'Call me later.',
      'Make sure you eat.',
      'I made a cake.',
      'Put it on the table.',
      'Find out when it starts.',
    ]
  assert.deepEqual(
    forIt.filter((said) => !canBeForIt(said)),
    [],
  )
  assert.deepEqual(forThem.filter(canBeForIt), [])
})

test('“Tell him I’ll come” never goes to him in these words', () => {
  for (const said of ['Tell him I’ll come', 'tell them yes', 'Ask Tola, he knows', 'Let her know I’m late'])
    assert.ok(passesOn(said), said)
  for (const said of ['Tell me more', 'Ask away!', 'Thank you', 'Let’s meet', 'Yes, tell him hi from me'])
    assert.ok(!passesOn(said), said)
})
