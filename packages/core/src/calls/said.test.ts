import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type Said, asText, cutLastWord, heard, inBlocks, isTalking, partOf, settle, wordsOfTheirs } from './said.ts'
import { talkInFront } from './front.ts'

const say = (all: readonly Said[], id: string, text: string, now: number, isDone = true) => heard(all, { id, text, isDone, now })

test('a sentence grows in place and never repeats itself', () => {
  let all: readonly Said[] = []
  all = say(all, 'a', 'Can', 0, false)
  all = say(all, 'a', 'Can you send', 400, false)
  all = say(all, 'a', 'Can you send it?', 900)
  assert.equal(all.length, 1)
  assert.deepEqual(all[0], { id: 'a', by: 'them', text: 'Can you send it?', at: 0, to: 900 })
})

test('a noise that turned out to be nothing leaves nothing', () => {
  const all = say(say([], 'a', 'Uh', 0, false), 'a', '', 300)
  assert.deepEqual(all, [])
})

test('a sentence we talked over keeps the words that were heard', () => {
  const open = say([], 'a', 'so we will move the', 0, false)
  assert.equal(isTalking(open), true)
  const cut = settle(open)
  assert.equal(isTalking(cut), false)
  assert.deepEqual(say(cut, 'a', '', 3_000), cut)
  const [whole] = say(cut, 'a', 'So we will move the review.', 3_000)
  assert.equal(whole?.by === 'them' && whole.text, 'So we will move the review.')
})

test('only the word still being said is unsure', () => {
  const [open] = say([], 'a', 'by Friday at 3', 0, false)
  assert.ok(open?.by === 'them')
  assert.deepEqual(cutLastWord(open), ['by Friday at ', '3'])
  const [done] = settle([open])
  assert.ok(done?.by === 'them')
  assert.deepEqual(cutLastWord(done), ['by Friday at 3', ''])
})

test('sentences close together are one paragraph, and an answer always stands alone', () => {
  let all: readonly Said[] = say([], 'a', 'Hi.', 0)
  all = say(all, 'b', 'How are you?', 1_000)
  all = [...all, { id: 'c', by: 'you', text: 'Fine.', at: 2_000, how: 'said' }]
  all = say(all, 'd', 'Good.', 2_500)
  all = say(all, 'e', 'So.', 9_000)
  assert.deepEqual(
    inBlocks(all).map((block) => (block.by === 'them' ? block.lines.length : block.by)),
    [2, 'you', 1, 1],
  )
  assert.equal(wordsOfTheirs(all), 6)
  assert.equal(asText(all, { them: 'Them', you: 'You', gap: 'gone' }), 'Them: Hi. How are you?\n\nYou: Fine.\n\nThem: Good.\n\nThem: So.')
})

const TEN = 'one two three four five six seven eight nine ten'
/** Ten words every five seconds. */
const talked = (many: number) => Array.from({ length: many }, (_, i) => i).reduce<readonly Said[]>((all, i) => heard(all, { id: `s${i}`, text: `${i} ${TEN}`, isDone: true, now: i * 5_000 }), [])

test('the part to sign is the last few sentences, not all of it', () => {
  assert.deepEqual(partOf(talked(8))?.ids, ['s5', 's6', 's7'])
  assert.deepEqual(partOf(talked(1))?.ids, ['s0'])
  assert.equal(partOf([]), undefined)
})

test('it goes back no further than where somebody stopped', () => {
  const all = say(say(talked(3), 'a', 'And now the weather.', 40_000), 'b', 'It will rain on Friday.', 43_000)
  assert.deepEqual(partOf(all)?.ids, ['a', 'b'])
})

test('a sentence still being said waits for the next time, unless it is all there is', () => {
  assert.deepEqual(partOf(say(talked(2), 'x', 'and then we', 11_000, false))?.ids, ['s0', 's1'])
  assert.deepEqual(partOf(say([], 'x', 'and then we', 0, false))?.ids, ['x'])
})

test('from a sentence they pressed it goes on only while it says too little', () => {
  assert.deepEqual(partOf(talked(4), 's1')?.ids, ['s1'])
  const all = say(say([], 'a', 'Exactly.', 0), 'b', 'So the train leaves at nine from the other side.', 1_500)
  assert.equal(partOf(all, 'a')?.text, 'Exactly. So the train leaves at nine from the other side.')
  assert.equal(partOf(all, 'gone'), undefined)
})

test('the talk goes along as the newest of it, with who said what', () => {
  const all: readonly Said[] = [...talked(2), { id: 'y', by: 'you', text: 'Four is better.', at: 20_000, how: 'said' }]
  const front = talkInFront(all, 60, { title: 'Plan review', who: ['Sam'], where: 'Zoom' })
  assert.equal(front?.text, `THEM: 1 ${TEN}\nYOU: Four is better.`)
  assert.equal(front?.title, 'Plan review, Sam')
  assert.equal(front?.isTalk, true)
  assert.equal(talkInFront([], 60), undefined)
})
