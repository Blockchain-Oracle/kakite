// Whose hands are read when more than one person is there. The wrong person's words would go out as yours.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Cut, Face } from '../src/signing/cut.ts'
import { LEFT_MS, TWO_PEOPLE_FOR_MS } from '../src/signing/numbers.ts'
import type { Side } from '../src/signing/watching.ts'
import { whoSigns } from '../src/signing/who-signs.ts'

const LOOKS_EVERY_MS = 500
const left: Face = { x: 0.25, y: 0.3, width: 0.12 },
  right: Face = { x: 0.75, y: 0.3, width: 0.12 }

function begin({ isBusy = false } = {}) {
  let cut: Cut | undefined,
    pick: ((side: Side) => void) | undefined,
    at = 0
  const who = whoSigns({
    picture: { camera: { width: 1280, height: 720 }, size: { width: 640, height: 480 }, cut: (to) => (cut = to) },
    isBusy: () => isBusy,
    isAsked: () => Boolean(pick),
    asks: (picks) => (pick = picks),
    decided: () => (pick = undefined),
  })
  return {
    who,
    /** These people are there for so long. */
    see(people: Face[], forMs: number) {
      for (const end = at + forMs; at < end; at += LOOKS_EVERY_MS) who.look(people, people, at)
    },
    isAsked: () => Boolean(pick),
    pick: (side: Side) => pick?.(side),
    hides: () => cut?.hide.length ?? 0,
  }
}

test('you’re alone, so nobody is asked and nobody is painted over', () => {
  const it = begin()
  it.see([left], 5_000)
  assert.equal(it.isAsked(), false)
  assert.equal(it.hides(), 0)
  assert.ok(it.who.isThere([left]))
})

test('two people from the beginning: it asks, and shows nothing of either until somebody says', () => {
  const it = begin()
  it.see([left, right], TWO_PEOPLE_FOR_MS * 2)
  assert.ok(it.isAsked())
  assert.ok(it.who.unclearSince !== undefined)
  assert.equal(it.hides(), 1)
  // It's shown like a mirror: who stands on your left stands on the camera's right.
  it.pick('left')
  assert.equal(it.isAsked(), false)
  assert.equal(it.who.unclearSince, undefined)
  assert.ok(it.who.isThere([left, right]))
  assert.ok(it.hides() > 0)
})

test('somebody walks past, and nobody is asked', () => {
  const it = begin()
  it.see([left, right], LOOKS_EVERY_MS)
  it.see([left], LEFT_MS * 2)
  assert.equal(it.isAsked(), false)
})

test('you were there alone, and somebody comes: they’re painted over, and you aren’t asked', () => {
  const it = begin()
  it.see([left], TWO_PEOPLE_FOR_MS * 2)
  it.see([left, right], TWO_PEOPLE_FOR_MS * 4)
  assert.equal(it.isAsked(), false)
  assert.ok(it.hides() > 0)
})

test('while something is being signed nobody is asked', () => {
  const it = begin({ isBusy: true })
  it.see([left, right], TWO_PEOPLE_FOR_MS * 4)
  assert.equal(it.isAsked(), false)
})

test('somebody comes while it knows you: they’re painted over, and it says so as long as they’re there', () => {
  const it = begin()
  it.see([left], 5_000)
  assert.equal(it.who.withOthers, false)
  it.see([left, right], 2_000)
  assert.equal(it.isAsked(), false)
  assert.ok(it.who.withOthers)
  assert.ok(it.hides() > 0)
  it.see([left], LEFT_MS * 2)
  assert.equal(it.who.withOthers, false)
})

test('your face fills the picture: your hands don’t fit in it', () => {
  const it = begin()
  it.see([left], 1_000)
  assert.equal(it.who.isClose, false)
  it.see([{ ...left, width: 0.52 }], 1_000)
  assert.ok(it.who.isClose)
})
