import assert from 'node:assert/strict'
import { test } from 'node:test'
import { introduction, linkMessage, linkPreview } from '../src/link/message.ts'

test('public previews keep email addresses out and show only the first name on a talk', () => {
  assert.equal(linkPreview('talk', '  Kemi  Adams ').title, 'Kemi wants to talk with you')
  assert.equal(linkPreview('letter', ' Kemi Adams ').title, 'Kemi Adams sent you this, signed')
  for (const kind of ['letter', 'talk'] as const) {
    assert.deepEqual(linkPreview(kind, 'kemi@example.org'), linkPreview(kind))
    assert.deepEqual(linkPreview(kind, '   '), linkPreview(kind))
  }
})

test('copy and share keep the reviewed introduction and the exact link together', () => {
  for (const kind of ['letter', 'talk'] as const) {
    const address = 'https://example.org/' + kind
    assert.equal(linkMessage(kind, '  Send it.\nSee you there! ', address), 'Send it.\nSee you there!\n' + address)
    assert.equal(linkMessage(kind, ' \n ', address), introduction[kind] + '\n' + address)
  }
})
