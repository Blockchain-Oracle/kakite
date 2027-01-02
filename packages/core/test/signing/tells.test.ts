// What's said beside whoever signs to you, and when their words stand under them.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Fault } from '../../src/faults.ts'
import { tellsOfSigner, wordsUnderThem } from '../../src/signing/tells.ts'

const usual = { isShort: false, isLate: false, wasFull: false, isOnScreen: true, words: 'The rent goes up.' },
  signs = { phase: 'signing', isThere: true } as const,
  comes = { phase: 'coming', isThere: false } as const,
  not = (code: 'places-taken' | 'sign-speak-down' | 'cant-show-signer') => ({
    phase: 'words' as const,
    isThere: false,
    fault: new Fault(code),
  })

test('while they sign, nothing is said about it, only when it isn’t all of it', () => {
  assert.equal(tellsOfSigner({ ...usual, now: signs }), undefined)
  assert.deepEqual(tellsOfSigner({ ...usual, now: signs, isShort: true }), {
    says: 'The short version.',
    isQuiet: true,
  })
  const lost = 'It says “not” somewhere, and this doesn’t.'
  // What they have to know is said on a paper too.
  assert.deepEqual(tellsOfSigner({ ...usual, now: signs, isShort: true, says: lost }), { says: lost })
  assert.equal(tellsOfSigner({ ...usual, now: { ...signs, phase: 'done' }, isShort: true, says: lost }), undefined)
})

test('a moment of waiting needs no words, and a longer one does', () => {
  assert.equal(tellsOfSigner({ ...usual, now: comes }), undefined)
  assert.equal(tellsOfSigner({ ...usual }), undefined)
  assert.equal(tellsOfSigner({ ...usual, now: comes, isLate: true })?.says, 'Signing is on its way.')
  assert.equal(tellsOfSigner({ ...usual, isLate: true })?.says, 'Signing is on its way.')
  // Between two sentences they're still there.
  assert.equal(tellsOfSigner({ ...usual, now: { ...comes, isThere: true }, isLate: true }), undefined)
})

test('when nobody has room it says so, tries again by itself, and goes on saying it until somebody comes', () => {
  const full = tellsOfSigner({ ...usual, now: not('places-taken') })
  assert.match(full!.says, /^Everybody’s signing right now\./)
  assert.equal(full!.can, 'by itself')
  assert.deepEqual(tellsOfSigner({ ...usual, now: comes, wasFull: true }), full)
  assert.equal(tellsOfSigner({ ...usual, now: signs, wasFull: true }), undefined)
})

test('when it can’t come, it can be tried again, and the words are there if they stand nowhere else', () => {
  const down = tellsOfSigner({ ...usual, now: not('sign-speak-down') })
  assert.deepEqual(down, { says: 'Sign-Speak isn’t answering. It isn’t you.', can: 'try again' })
  assert.equal(tellsOfSigner({ ...usual, now: not('sign-speak-down'), isOnScreen: false })?.words, usual.words)
  assert.equal(tellsOfSigner({ ...usual, now: not('cant-show-signer') })?.can, undefined)
})

test('another language that can’t be read says that, and whoever isn’t signed in is asked to', () => {
  const unread = tellsOfSigner({ ...usual, fault: new Fault('sign-speak-down') })
  assert.equal(unread?.says, 'I can’t read this language right now.')
  assert.equal(unread?.can, 'try again')
  assert.equal(tellsOfSigner({ ...usual, fault: new Fault('sign-in-first') })?.can, 'sign in')
})

test('the words stand under them only when they stand nowhere else, and never for whoever wants signs alone', () => {
  assert.equal(wordsUnderThem({ isOnScreen: true, answers: 'both' }), false)
  assert.equal(wordsUnderThem({ isOnScreen: false, answers: 'both' }), true)
  assert.equal(wordsUnderThem({ isOnScreen: false, answers: 'words' }), true)
  assert.equal(wordsUnderThem({ isOnScreen: false, answers: 'signs' }), false)
})
