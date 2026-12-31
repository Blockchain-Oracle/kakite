// A song that's taken for talk would be written down and signed, all day long. So this has a test.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newJudge } from '../src/hearing/plays.ts'
import type { Named } from '../src/hearing/sounds.ts'

const every = (
  judge: ReturnType<typeof newJudge>,
  from: number,
  looks: number,
  one: { talk: number; music?: number; sings?: number; named?: Named },
) => {
  const said: Named[] = []
  for (let i = 0; i < looks; i += 1) {
    const named = judge.hear({ at: from + i * 500, music: 0, sings: 0, named: undefined, ...one })
    if (named) said.push(named)
  }
  return said
}

test('somebody who talks is noticed at the second look, and a song never', () => {
  const talk = newJudge(),
    song = newJudge()
  every(talk, 1_000, 1, { talk: 0.98 })
  assert.equal(talk.talks(1_000), false)
  every(talk, 1_500, 1, { talk: 0.98 })
  assert.equal(talk.talks(1_500), true)
  every(song, 1_000, 200, { talk: 0.1, music: 0.95 })
  assert.equal(song.talks(101_000), false)
})
test('a pause in a video is not the end of it, and a song after it is', () => {
  const its = newJudge()
  every(its, 0, 10, { talk: 0.95 })
  every(its, 5_000, 9, { talk: 0.05, music: 0.4 })
  assert.equal(its.talks(9_000), true)
  assert.ok(its.talkedFor(9_000) > 8_000)
  every(its, 9_500, 6, { talk: 0.02, music: 0.95 })
  assert.equal(its.talks(12_000), false)
  assert.equal(its.talkedFor(12_000), 0)
})
test('another sound gets its word once, and not in a song or while somebody talks', () => {
  assert.deepEqual(every(newJudge(), 0, 20, { talk: 0, named: 'dog' }), ['dog'])
  assert.deepEqual(every(newJudge(), 0, 20, { talk: 0, music: 0.9, named: 'siren' }), [])
  assert.deepEqual(every(newJudge(), 0, 20, { talk: 0.9, named: 'laughing' }), [])
  const its = newJudge()
  every(its, 0, 1, { talk: 0, named: 'ringing' })
  assert.deepEqual(every(its, 61_000, 1, { talk: 0, named: 'ringing' }), ['ringing'])
})
test('one short word is enough when it’s very sure, and a song without instruments stops being signed', () => {
  const word = newJudge(),
    sung = newJudge()
  every(word, 1_000, 1, { talk: 0.96 })
  every(word, 1_500, 1, { talk: 0 })
  assert.equal(word.talks(1_500), true)
  every(sung, 0, 10, { talk: 0.9 })
  every(sung, 5_000, 1, { talk: 0.9, sings: 0.05 })
  every(sung, 5_500, 8, { talk: 0.9 })
  assert.equal(sung.talks(9_000), false)
  every(sung, 9_500, 10, { talk: 0.9 })
  assert.equal(sung.talks(14_000), true)
})
