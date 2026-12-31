import assert from 'node:assert/strict'
import { test } from 'node:test'
import { likelyLanguages } from '../src/talk/likely-language.ts'

const at = (zone: string, its = {}) => likelyLanguages({ spoken: [], reads: [], not: 'en-US', zone, ...its })

test('nobody has talked in another language yet, so it’s what is spoken there', () => {
  assert.deepEqual(at('Africa/Lagos'), ['yo', 'ha'])
  assert.deepEqual(at('America/Chicago'), ['es', 'zh'])
  assert.deepEqual(at(''), ['es', 'zh'])
})
test('what people talked in before comes first, then what this device is set to', () => {
  assert.deepEqual(at('Africa/Lagos', { spoken: ['fr'] }), ['fr', 'yo'])
  assert.deepEqual(at('Europe/Paris', { reads: ['en-GB', 'fr-FR'] }), ['fr', 'es'])
})
test('never the one it isn’t, and never the same one twice', () => {
  assert.deepEqual(at('America/New_York', { spoken: ['es-MX', 'es'], not: 'en' }), ['es', 'zh'])
  assert.deepEqual(at('America/New_York', { not: 'es' }), ['en', 'zh'])
})
