import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ITS_PLACE } from '@kakite/core/inbox/codes'
import { forBrain } from '../src/apps/what-came-back.ts'

const WORDS = 'Hi Abena,\n\n482913\n\nEnter it within ten minutes.',
  CODE = {
    messageId: '19b7c482913aa10f',
    subject: 'Your verification code',
    sender: 'Fern <hello@fern.example>',
    messageText: WORDS,
    preview: { body: 'Hi Abena, 482913 Enter it within ten minutes.' },
    payload: { parts: [{ mimeType: 'text/plain', body: { data: Buffer.from(WORDS).toString('base64url') } }] },
  },
  ORDER = {
    messageId: '19b7c482914aa10f',
    subject: 'Your order is on its way',
    sender: 'Fern <hello@fern.example>',
    messageText: 'Order 771204 comes on Friday.',
  }

test('rule 28: whoever thinks never hears a code to sign in, also not the way it’s written for machines', () => {
  const heard = forBrain({ messages: [CODE, ORDER] }, {})
  assert.doesNotMatch(heard.replaceAll(CODE.messageId, ''), /482913/)
  assert.ok(!heard.includes(CODE.payload.parts[0]!.body.data))
  assert.ok(heard.includes(ITS_PLACE))
  // Which letter it was is needed to open it or to put it away.
  assert.ok(heard.includes(CODE.messageId))
  // And what one email is about says nothing about the next.
  assert.ok(heard.includes(ORDER.messageText))
})
