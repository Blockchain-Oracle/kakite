import assert from 'node:assert/strict'
import { test } from 'node:test'
import { kindOf, levelKey, sendKeyOf } from './kinds.ts'

test('an email and a chat each keep their own way of sounding', () => {
  assert.equal(kindOf('com.apple.mail'), 'email')
  assert.equal(kindOf('com.tinyspeck.slackmacgap'), 'chat')
  assert.equal(kindOf('com.apple.Notes'), undefined)
  assert.equal(new Set([levelKey(), levelKey('email'), levelKey('chat')]).size, 3)
})

test('send is only pressed in apps whose key we know', () => {
  assert.ok(sendKeyOf('com.apple.mail'))
  assert.equal(sendKeyOf('com.apple.Terminal'), undefined)
  assert.equal(sendKeyOf(undefined), undefined)
})
