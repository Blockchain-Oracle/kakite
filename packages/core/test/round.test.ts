import assert from 'node:assert/strict'
import test from 'node:test'
import { nameSaidIn, namesSaid } from '../src/talk/round.ts'

const line = (words: string, voice?: number) => ({ words, voice, isDraft: false })

test('a name is found the ways people say it', () => {
  for (const [said, name] of [
    ['I’m Daniel.', 'Daniel'],
    ["Hi, I'm Tola", 'Tola'],
    ['My name is Mary Ann.', 'Mary Ann'],
    ['maya', 'Maya'],
    ['Ben here.', 'Ben'],
    ['Daniel, his brother.', 'Daniel'],
    ['Yeah, this is Chidi, nice to meet you!', 'Chidi'],
    ['I am Ada. I sit next to him.', 'Ada'],
  ] as const)
    assert.equal(nameSaidIn(said), name, said)
})

test('what isn’t a name isn’t taken for one', () => {
  for (const said of [
    'I’m his brother.',
    'What did she say?',
    'Sorry?',
    'I’m fine',
    'Can you pass the salt please',
    'Table 4',
    '',
  ])
    assert.equal(nameSaidIn(said), undefined, said)
})

test('they sit in the order they said it, and a voice belongs to one name', () => {
  assert.deepEqual(namesSaid([line('I’m Daniel'), line('Tola', 2), line('What?', 1), line('I’m Maya', 3)], []), [
    { name: 'Daniel' },
    { name: 'Tola', id: 2 },
    { name: 'Maya', id: 3 },
  ])
  // Heard again, the first one has a voice now, and the second one is put right.
  assert.deepEqual(
    namesSaid([line('I’m Daniel'), line('Tola', 2), line('Daniel', 1), line('No, Lola', 2)], [{ id: 1, name: 'Dan' }]),
    [
      { name: 'Dan', id: 1 },
      { name: 'Lola', id: 2 },
    ],
  )
})
