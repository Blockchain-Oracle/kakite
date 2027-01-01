import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { MadeFile } from '../../src/kept/file.ts'
import type { Step } from '../../src/kept/job.ts'
import { asksFor, changeLike, changingNow, fillsIn, likeThat, madeNow, saysMissing } from '../../src/kept/made.ts'

const file = (id: string, more: Partial<MadeFile> = {}): MadeFile => ({
  id,
  n: 1,
  name: 'Mom’s card',
  kind: 'pdf',
  size: 1,
  asked: 'Make a birthday card for my mom.',
  open: [],
  job: 'job',
  step: 'card',
  madeAt: '2026-12-30T17:48:00Z',
  ...more,
})
const step = (more: Partial<Step> = {}): Step => ({ id: 'card', says: 'Mom’s card', stands: 'done', ...more }),
  three = [1, 2, 3].map((number) => file(`${number}`, { number })),
  done = (...steps: Step[]) => ({ stands: 'done' as const, steps })

test('three looks of one thing are there to pick from, in their order, until one is picked', () => {
  const job = done(step({ files: ['3', '1', '2'] }))
  const made = madeNow(job, [three[2]!, three[0]!, three[1]!])
  assert.equal(made?.is, 'pick')
  assert.deepEqual(
    made?.of.map(({ id }) => id),
    ['1', '2', '3'],
  )
  const after = madeNow(job, [three[0]!, { ...three[1]!, picked: true }, three[2]!])
  assert.equal(after?.is, 'there')
  assert.equal(after?.of[0]?.id, '2')
})
test('one for each aunt is nothing to pick from', () => {
  assert.equal(madeNow(done(step({ files: ['a', 'b'] })), [file('a'), file('b')]), undefined)
})
test('what’s missing is asked for, and after that it’s only there', () => {
  const job = done(step({ files: ['a'] }))
  assert.equal(madeNow(job, [file('a', { open: ['the time'] })])?.is, 'missing')
  assert.equal(madeNow(job, [file('a')])?.is, 'there')
})
test('with something else done beside it, or while it still goes on, each thing has its own line', () => {
  const made = step({ files: ['a'] })
  assert.equal(madeNow(done(made, step({ id: 'b', says: 'Dinner' })), [file('a')]), undefined)
  const looking = step({ id: 'b', looks: true, stands: 'doing' })
  assert.equal(madeNow({ stands: 'going', steps: [made, looking] }, [file('a')]), undefined)
  // What it only looked at is nothing it did.
  assert.equal(madeNow(done(step({ id: 'b', looks: true }), made), [file('a')])?.is, 'there')
  // Something else didn't work, and that has to be seen.
  assert.equal(madeNow(done(made, step({ id: 'b', says: 'Dinner', stands: 'no' })), [file('a')]), undefined)
  // Thrown away meanwhile.
  assert.equal(madeNow(done(made), [file('a', { gone: true })]), undefined)
})

test('it’s shown as soon as it’s there, and what’s missing only with the sentence about it', () => {
  const job = { stands: 'going' as const, steps: [step({ files: ['a'] })] }
  assert.equal(madeNow(job, [file('a')])?.is, 'there')
  assert.equal(madeNow(job, [file('a', { open: ['the time'] })]), undefined)
})
test('“Make it blue.”: the old one stays until the new one is there, and it’s back when that’s taken back', () => {
  const red = file('red'),
    blue = file('blue', { before: 'red', step: 'blue' }),
    making = step({ id: 'blue', looks: true, stands: 'doing', makes: 1, made: 0 })
  assert.equal(changingNow({ stands: 'going', steps: [], file: 'red' }, [red])?.id, 'red')
  assert.equal(changingNow({ stands: 'going', steps: [making], file: 'red' }, [red])?.id, 'red')
  const made = step({ id: 'blue', files: ['blue'], canUndo: true })
  assert.equal(changingNow({ stands: 'going', steps: [made], file: 'red' }, [red, blue]), undefined)
  assert.equal(madeNow({ stands: 'done', steps: [made], file: 'red' }, [red, blue])?.of[0]?.id, 'blue')
  const undone = { stands: 'done' as const, steps: [{ ...made, stands: 'undone' as const }], file: 'red' }
  assert.equal(madeNow(undone, [red])?.of[0]?.id, 'red')
  // It wasn't changed from anything, so there's nothing to go back to.
  assert.equal(madeNow({ ...undone, file: undefined as never }, [red]), undefined)
})

test('it says what it doesn’t know in its own sentence, or in the words from the file', () => {
  const own = 'I made the poster. I don’t know when it starts. Tell me.'
  assert.equal(saysMissing(['the time'], own), 'I don’t know when it starts.')
  assert.equal(saysMissing(['the time'], "I don't know when it starts."), 'I don’t know when it starts.')
  assert.equal(saysMissing(['the time'], 'Here it is.'), 'I don’t know the time.')
  assert.equal(saysMissing(['the time', 'the place', 'the price']), 'I don’t know the time, the place and the price.')
})
test('each missing thing is asked for in its own word', () => {
  const all: [string, string, string | undefined][] = [
    ['the time', 'When?', 'At ten.'],
    ['when it starts', 'When?', 'At ten.'],
    ['the date', 'Which day?', 'On Saturday.'],
    ['the address', 'Where?', 'At my place.'],
    ['the price of a ticket', 'How much?', 'Ten dollars.'],
    ['your phone number', 'Which one?', undefined],
    ['the number of guests', 'How many?', 'Twenty.'],
    ['the name of the school', 'Which name?', undefined],
    ['who it’s from', 'Who?', undefined],
    ['the colour of the door', 'Type it', undefined],
  ]
  for (const [called, asks, like] of all) assert.deepEqual([asksFor(called), likeThat(called)], [asks, like], called)
})
test('what they typed goes along alone, or with its name when several are open', () => {
  assert.equal(fillsIn(['the time'], [' at ten ']), 'at ten')
  assert.equal(fillsIn(['the time', 'the place'], ['at ten', '']), 'The time: at ten.')
  assert.equal(fillsIn(['the time', 'the place'], ['ten', 'my garden']), 'The time: ten. The place: my garden.')
  assert.equal(fillsIn(['the time'], []), '')
})
test('what they could say about it fits what it is', () => {
  assert.equal(changeLike(file('a')), 'Make it blue.')
  assert.equal(changeLike(file('a', { before: 'b' })), 'Add a bird.')
  assert.equal(changeLike(file('a', { kind: 'docx' })), 'Make it shorter.')
  assert.equal(changeLike(file('a', { kind: 'xlsx' })), 'Add a total.')
})
