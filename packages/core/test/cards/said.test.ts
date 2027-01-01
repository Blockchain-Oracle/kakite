import assert from 'node:assert/strict'
import { test } from 'node:test'
import { couldBeSend, isANod, saidToCard } from '../../src/cards/card.ts'

test('only “send” is a yes', () => {
  for (const said of [
    'Send.',
    'send it',
    'Yes, send it!',
    'Send them all'.replace(' all', ''),
    'Send all of them',
    'OK send',
    'Send it now please',
  ])
    assert.equal(saidToCard(said), 'send', said)
  for (const said of [
    'Don’t send it',
    'Do not send',
    'Looks good',
    'Yes',
    'OK',
    'Send it tomorrow',
    'Send it to Sam',
    'Did you send it?',
    'I send',
    'Not send',
    'Shorter',
    'Sent',
  ])
    assert.notEqual(saidToCard(said), 'send', said)
  for (const said of ['Stop', 'Take it back', 'No, wait', 'Don’t send it']) assert.equal(saidToCard(said), 'back', said)
  // What the reader really made of people signing it, on 29 December. Only with the card in front of them.
  for (const said of [
    'Send him now.',
    "I'll send it to you.",
    'Send her.',
    'Send it to her.',
    'Send your message.',
    "I'm going to send it to you.",
    'Yes, send him.',
    'Yes, send it to him.',
  ]) {
    assert.equal(saidToCard(said, true), 'send', said)
    assert.notEqual(saidToCard(said), 'send', said)
  }
  for (const said of [
    "Don't send him.",
    "Don't send her.",
    'Do not send it to him.',
    "I don't send them to you.",
    'Wait a minute.',
    'Wait, stop!',
  ])
    assert.equal(saidToCard(said, true), 'back', said)
  for (const said of [
    'Send your comments.',
    'You need to send her.',
    'I sent it to her.',
    'Send.',
    "I'll send it to her.",
    'OK, please just send all of them now, please.',
  ])
    assert.ok(couldBeSend(said), said)
  for (const said of [
    "Don't send him.",
    'Shorter.',
    "Tell Maya I'll send it to her tomorrow after work.",
    'Thank you.',
  ])
    assert.ok(!couldBeSend(said), said)
  for (const said of [
    'She sent him.',
    "I'll send it to you tomorrow.",
    'Send it to Sam.',
    'Did you send it?',
    "That's it.",
    'It looks good.',
    'Send him a heck.',
    'I look good.',
    'Not yet',
  ])
    assert.equal(saidToCard(said, true), undefined, said)
})

/* ---------- in the app's own drafts ---------- */

test('30: a nod is no yes, and everything with a wish in it is no nod', () => {
  for (const said of ['Yes.', 'OK', 'Yes, that’s fine.', 'Looks good!', 'Perfect', 'That is right.', 'It’s all good'])
    assert.ok(isANod(said) && saidToCard(said, true) !== 'send', said)
  for (const said of [
    '',
    'Send it',
    'Not good',
    'Yes, but shorter',
    'That’s not fine.',
    'Good morning',
    'Make it good',
  ])
    assert.ok(!isANod(said), said)
})
