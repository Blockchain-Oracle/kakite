import assert from 'node:assert/strict'
import { test } from 'node:test'
import { answerTo, disputes, question, replaceChoice, replayRange } from '../src/signing/disputes.ts'

test('only facts in the outgoing body, one at a time and in order', () => {
  const body = 'Meet Daniel on Friday at 5.'
  const q = disputes('Tell Ada: Meet Daniel on Friday at five.', 'Tell Ada: Meet David on Monday at six.', body)
  assert.deepEqual(q.map(question), ['Daniel or David?', 'Friday or Monday?', '5 or six?'])
  assert.equal(replaceChoice(body, q[1]!), 'Meet Daniel on Monday at 5.')
  assert.equal(answerTo(q[1]!, 'Monday.'), 'other')
  assert.equal(answerTo(q[1]!, 'Not Monday'), undefined)
  assert.equal(answerTo(q[1]!, 'Friday or Monday'), undefined)
  assert.deepEqual(disputes('Tell Ada I like it', 'Tell Chloe I love it', 'I like it.'), [])
  assert.deepEqual(disputes('I like it', 'I love it', 'I like it.'), [])
  assert.deepEqual(disputes('Meet on Friday at five', 'Meet on Friday at 5', body), [])
  assert.deepEqual(disputes('Meet on Friday', 'Meet on Monday', 'Friday, not Friday.'), [])
})
test('a missing negative gets two whole sentences, never the instruction or a single word', () => {
  const body = 'Yes, that’s fine.'
  const [q] = disputes(body, 'That’s not fine.', body)
  assert.equal(q?.whole, true)
  assert.equal(q?.first, body)
  assert.equal(q?.other, 'That’s not fine.')
  assert.equal(answerTo(q!, "That's not fine."), 'other')
  assert.equal(answerTo(q!, 'not'), undefined)
  assert.equal(
    disputes('Tell Maya yes, that’s fine.', 'Tell Maya that’s not fine.', body)[0]?.other,
    'that’s not fine.',
  )
})
test('range comes from a unique phrase on the original clip, else the whole sentence', () => {
  const p = { start: 1, end: 3, text: 'Meet me on Monday.' }
  assert.deepEqual(replayRange([p], 'Monday', 3), { start: 1, end: 3 })
  assert.equal(replayRange([p, p], 'Monday', 3), undefined)
  assert.equal(replayRange([p], 'Mon', 3), undefined)
  assert.equal(replayRange(undefined, 'Monday', 3), undefined)
})

test('the recipient in the request and a capitalized verb are not editable message facts', () => {
  assert.deepEqual(disputes('Bring the poster.', 'Cancel the poster.', 'Bring the poster.'), [])
  assert.deepEqual(
    disputes(
      'Tell Maya I’ll see Sam on Friday.',
      'Tell Fred I’ll see Sam on Monday.',
      'Hi Maya, I’ll see Sam on Friday.',
    ).map(question),
    ['Friday or Monday?'],
  )
  assert.deepEqual(disputes('Maria called.', 'Marta called.', 'Maria called.').map(question), ['Maria or Marta?'])
})
