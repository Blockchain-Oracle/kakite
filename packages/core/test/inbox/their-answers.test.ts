// "Sunday. All three can." – and when that isn't certain, only that they've answered.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { togetherIn } from '../../src/inbox/their-answers.ts'

const zone = 'Europe/London',
  at = '2026-12-30T17:00:00Z',
  here = { now: Date.parse('2026-12-31T10:00:00Z'), zone },
  EVENING = { words: 'Dinner at mine? Which evening can you come?', at },
  NAMES = ['Daniel', 'Maya', 'Sam']
const all = (words: (string | undefined)[]) =>
    words.map((one, i) => ({
      name: NAMES[i]!,
      hasAnswered: one !== undefined,
      ...(one !== undefined && {
        said: [{ id: `${i}`, by: { name: NAMES[i]! }, at: '2026-12-30T19:00:00Z', words: one }],
      }),
    })),
  says = (...words: (string | undefined)[]) => togetherIn(EVENING, all(words), here)

test('the day that’s good for all of them, and what it’s called in a calendar', () => {
  assert.deepEqual(says('Sunday is good.', 'Any day but Saturday!', 'Sunday, after six'), {
    says: 'Sunday. All three can.',
    put: { title: 'Dinner with Daniel, Maya and Sam', asked: { day: '2027-01-03', part: 'evening' } },
  })
  assert.equal(says('Sunday', 'Sunday works').says, 'Sunday. Both can.')
  const two = says('Friday or Sunday', 'Any evening')
  assert.deepEqual([two.says, two.instead], ['Tomorrow. Both can.', '2027-01-03'])
  assert.equal(
    togetherIn(EVENING, all(['Friday or Sunday', 'Any evening']), here, two.instead).says,
    'Sunday. Both can.',
  )
})
test('not everybody can', () => {
  const two = says('Sunday', 'Friday', 'Friday or Sunday')
  assert.deepEqual(
    [two.says, two.put?.title, two.instead],
    ['Tomorrow. Two of three can.', 'Dinner with Maya and Sam', '2027-01-03'],
  )
  assert.deepEqual(says('Sunday', 'Friday', 'Saturday'), { says: 'No evening works for everybody.' })
  assert.deepEqual(says('Any evening', 'Any evening is fine', 'Whenever you like'), {
    says: 'Any evening is good for all three.',
  })
})
test('one that isn’t certain, and nothing is said but that they’ve answered', () => {
  for (const words of ['Sunday, if I’m back', 'I can’t do Friday.', 'What should I bring?'])
    assert.deepEqual(says('Sunday', 'Sunday', words), { says: 'All three answered.' }, words)
  assert.deepEqual(says('Any day but Friday', 'Any day but Sunday'), { says: 'Both answered.' })
  const unread = all(['Sunday', 'Sunday', 'Sunday'])
  assert.equal(
    togetherIn(EVENING, [unread[0]!, unread[1]!, { name: 'Sam', hasAnswered: true }], here).says,
    'All three answered.',
  )
})
test('looked at before everybody has answered', () => {
  assert.equal(says('Sunday', 'Sunday', undefined).says, 'Two of three answered.')
  assert.equal(says(undefined, undefined, undefined).says, 'Nobody has answered yet.')
})
test('a question with a yes or a no', () => {
  const ask = (...words: string[]) =>
    togetherIn({ words: 'Dinner at mine on Sunday at seven? Can you come?', at }, all(words), here)
  const yes = ask('Yes, I’ll be there', 'Yes! I’ll bring wine.', 'Sure')
  assert.equal(yes.says, 'All three said yes.')
  assert.deepEqual(yes.put?.asked, { day: '2027-01-03', at: '2027-01-03T19:00:00.000Z' })
  const mixed = ask('Yes', 'No, sorry', 'Yes')
  assert.deepEqual([mixed.says, mixed.put?.title], ['Two said yes, one said no.', 'Dinner with Daniel and Sam'])
  assert.deepEqual(ask('No', 'No', 'No'), { says: 'All three said no.' })
  assert.equal(ask('Yes', 'Yes, if I’m back by then', 'Yes').says, 'All three answered.')
  assert.equal(
    togetherIn({ words: 'Pizza or pasta?', at }, all(['Yes', 'Yes', 'Yes']), here).says,
    'All three answered.',
  )
})
