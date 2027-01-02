// What the microphone button of a meeting says, in the words apps really use.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isMutedBy } from '../../../src/talk/ways/muted.ts'

const is = (name: string, isPressed?: boolean) => isMutedBy({ name, isPressed })

test('a button says what it does next, so "Unmute" means muted', () => {
  for (const name of [
    'Unmute',
    'Unmute my audio',
    'Unmute mic',
    'Unmute audio',
    'Turn on microphone',
    'Turn on microphone (⌘ + d)',
    'Unmute (⌘D)',
    'unmute microphone',
    'Turn mic on',
  ])
    assert.equal(is(name), true, name)
  for (const name of [
    'Mute',
    'Mute my audio',
    'Mute mic',
    'Mute audio',
    'Turn off microphone',
    'Turn off microphone (⌘ + d)',
    'Mute (⌘⇧M)',
    'Mute myself',
  ])
    assert.equal(is(name), false, name)
})

test('one that stays down is called the same both times', () => {
  assert.equal(is('Mute', true), true)
  assert.equal(is('Mute', false), false)
})

test('what only sounds like it isn’t it', () => {
  for (const name of [
    'Mute notifications',
    'Mute Maya',
    'Unmute chat',
    'Mute all',
    'Mute participants upon entry',
    'Turn on camera',
    'Muted',
    'Audio settings',
    'Stummschalten',
    '',
  ])
    assert.equal(is(name), undefined, name)
})
