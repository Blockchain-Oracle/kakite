import assert from 'node:assert/strict'
import { test } from 'node:test'
import { agreedIn, toAgree, wrongIn, type ToAgree } from '../src/talk/agreed.ts'
import { goesOnWith, keptFrom } from '../src/talk/keeping.ts'
import {
  agreedToSign,
  namedIn,
  saidIn,
  titleIn,
  toDoIn,
  withMore,
  without,
  wordsIn,
  type KeptTalk,
} from '../src/kept/talk.ts'
import type { Line, TalkNow } from '../src/talk/talk.ts'

const them = (id: string, words: string, voice?: number | 'someone', more = {}): Line => ({
  by: 'them',
  id,
  at: 1_000,
  words,
  isDraft: false,
  unsure: [],
  voice,
  ...more,
})
const you = (id: string, words: string, is: 'said' | 'waits' = 'said'): Line => ({
  by: 'you',
  id,
  at: 2_000,
  words,
  is,
  upTo: 0,
})
const its = { where: 'here', ended: '2026-12-30T10:00:00.000Z' } as const
const talk = (): KeptTalk =>
  keptFrom(
    {
      lines: [
        them('a', 'Can you bring the tickets?', 1),
        you('b', 'Yes, I will bring them'),
        them('c', 'I will pay 40 dollars', 2),
        them('d', 'Fine', 'someone'),
        you('e', 'Nobody heard this', 'waits'),
      ],
      people: [
        { id: 1, n: 1, name: 'Ade' },
        { id: 2, n: 2 },
      ],
    } satisfies Pick<TalkNow, 'lines' | 'people'>,
    its,
  )

test('a kept talk says who said what, and nothing that nobody heard', () => {
  assert.equal(
    wordsIn(talk(), 'Kemi'),
    'Ade: Can you bring the tickets?\nKemi: Yes, I will bring them\nPerson 2: I will pay 40 dollars\nSomeone: Fine',
  )
  assert.equal(titleIn(talk()), 'Talk with Ade')
})
test('a name that’s put right is right everywhere, and the same name twice is one person', () => {
  const named = namedIn(
    {
      ...talk(),
      agreed: {
        at: its.ended,
        short: 'Person 2 pays.',
        agreed: [],
        promised: [{ who: 2, words: 'Person 2 pays $40.', from: ['c'] }],
      },
    },
    2,
    'Zoe',
  )
  assert.equal(titleIn(named), 'Talk with Ade and Zoe')
  assert.deepEqual([named.agreed?.short, named.agreed?.promised[0]?.words], ['Zoe pays.', 'Zoe pays $40.'])
  const one = namedIn(named, 2, 'ade')
  assert.deepEqual([one.people.length, one.lines[2]?.who, one.agreed?.promised[0]?.who], [1, 1, 1])
})
test('whoever is taken out leaves nothing behind, also not in what was made from it', () => {
  const left = without(
    { ...saidIn(talk(), 'd', 2), agreed: { at: its.ended, short: 'Person 2 pays 40.', agreed: [], promised: [] } },
    2,
  )
  assert.ok(!JSON.stringify(left).includes('40') && !JSON.stringify(left).includes('Fine') && left.people.length === 1)
})
test('what stands on no sentence, or says something else than its sentence, is noticed', () => {
  const said: ToAgree = {
    people: [
      { id: 0, name: 'Kemi' },
      { id: 1, name: 'Ade' },
      { id: 2, name: 'Zoe' },
    ],
    lines: [
      { who: 1, words: 'Can you bring the tickets on Friday?' },
      { who: 0, words: 'Yes, I will' },
      { who: 2, words: 'I will not pay for the hotel' },
    ],
  }
  assert.deepEqual(wrongIn(said, { words: 'You bring the tickets on Friday.', from: [1, 2] }, 0), [])
  assert.deepEqual(wrongIn(said, { words: 'Zoe will not pay for the hotel.', from: [3] }, 2), [])
  for (const [what, from, who] of [
    ['You bring the tickets on Monday.', [1, 2], 0],
    ['You bring 3 tickets on Friday.', [1, 2], 0],
    ['Zoe will pay for the hotel.', [3], 2],
    ['Ade will not pay for the hotel.', [3], 1],
    ['You bring the tickets.', [9], 0],
    ['Maya brings the tickets on Friday.', [1, 2], undefined],
  ] as const)
    assert.ok(wrongIn(said, { words: what, from: [...from] }, who).length > 0, what)
})
test('numbers of sentences lead back to the talk’s own sentences', () => {
  const { asked, skipped } = toAgree(talk(), 'Kemi'),
    back = agreedIn(talk(), skipped, {
      short: 'Ade wants the tickets.',
      agreed: [
        { words: 'You bring the tickets.', from: [1, 2] },
        { words: 'Made up.', from: [77] },
      ],
      promised: [],
    })
  assert.deepEqual(
    [asked.lines.length, asked.people.map(({ name }) => name), back.agreed.map(({ from }) => from)],
    [4, ['Kemi', 'Ade', 'Person 2'], [['a', 'b']]],
  )
})
const said = (lines: [number, string][]): ToAgree => ({
  people: [
    { id: 0, name: 'Kemi' },
    { id: 1, name: 'Ade' },
    { id: 2, name: 'Zoe' },
  ],
  lines: lines.map(([who, words]) => ({ who, words })),
})
test('a question is no promise, a sum stays what it was, and somebody else’s “not” isn’t lost', () => {
  for (const [lines, words, from] of [
    [
      [
        [1, 'Can you bring the tickets?'],
        [2, 'Yes, I will.'],
      ],
      'Ade will bring the tickets.',
      [1, 2],
    ],
    [[[1, 'I will pay $15.']], 'Ade will pay $3.', [1]],
    [
      [
        [1, 'I will not pay for the hotel.'],
        [2, 'Can I pay for the hotel?'],
      ],
      'Ade will pay for the hotel.',
      [1, 2],
    ],
  ] as [[number, string][], string, number[]][])
    assert.notDeepEqual(wrongIn(said(lines), { words, from }, 1), [], words)
  assert.deepEqual(
    wrongIn(
      said([
        [1, 'Dinner is at 15:00.'],
        [2, 'Fine'],
      ]),
      { words: 'Dinner is at 3 PM.', from: [1, 2] },
    ),
    [],
  )
})
test('what it isn’t sure of is said that way, and never goes on a list', () => {
  const unsure: KeptTalk = {
    ...talk(),
    agreed: {
      at: its.ended,
      short: '',
      agreed: [{ words: 'You bring the tickets.', from: ['b'] }],
      promised: [{ who: 0, words: 'You bring 3 tickets.', from: ['b'], unsure: true }],
    },
  }
  assert.match(agreedToSign(unsure), /not sure about this one\. You said: Yes, I will bring them/)
  assert.deepEqual(toDoIn(unsure), ['You bring the tickets.'])
})
test('a talk that goes on later keeps a name put right meanwhile, and says nothing twice', () => {
  const first = talk(),
    fixed = namedIn(first, 2, 'Zoe'),
    on = keptFrom(
      {
        lines: [...goesOnWith(first), them('f', 'See you Friday', 1)],
        people: [
          { id: 1, n: 1, name: 'Ade' },
          { id: 2, n: 2 },
        ] as TalkNow['people'],
        who: {},
      },
      its,
    )
  assert.deepEqual(
    on.lines.map(({ id }) => id),
    [...first.lines.map(({ id }) => id), 'f'],
  )
  assert.deepEqual(
    [wordsIn(withMore(fixed, on), 'Kemi').split('\n').at(-1), titleIn(withMore(fixed, on))],
    ['Ade: See you Friday', 'Talk with Ade and Zoe'],
  )
})
test('of a sentence that was stopped in another language, only what they heard counts', () => {
  const words = 'I’ll review it and pay $500 on Friday.',
    stopped = keptFrom(
      {
        lines: [
          them('a', '¿Puedes?', 1),
          {
            by: 'you',
            id: 'b',
            at: 2_000,
            words,
            theirs: 'Lo revisaré y pagaré $500 el viernes.',
            is: 'said',
            isCut: true,
            upTo: 12,
          },
        ],
        people: [],
      },
      its,
    )
  assert.ok(
    !wordsIn(stopped, 'Kemi').includes('500') && !JSON.stringify(toAgree(stopped, 'Kemi').asked).includes('500'),
  )
  assert.match(wordsIn(stopped, 'Kemi'), /Lo revisaré/)
})
