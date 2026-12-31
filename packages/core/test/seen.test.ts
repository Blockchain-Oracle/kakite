import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newSeen } from '../src/signing/seen.ts'

/** A canvas that only remembers what was drawn on it. */
const place = () => {
  const drawn: string[] = [],
    canvas = { width: 300, height: 150 }
  const pen = {
    canvas,
    clearRect: () => {},
    drawImage: (from: { label: string }) => drawn.push(from.label),
  }
  return { drawn, canvas, it: { ...canvas, getContext: () => pen } as unknown as HTMLCanvasElement }
}
const source = (label: string) => ({ width: 626, height: 1024, label })
const open = (from: object) => newSeen(from as HTMLCanvasElement)

test('two windows show the same signer, and shutting one leaves the other alone', () => {
  const signer = source('hello'),
    { seen, again } = open(signer),
    notch = place(),
    window = place()
  seen.shows(notch.it)
  const shut = seen.shows(window.it)
  signer.label = 'how'
  again()
  shut()
  signer.label = 'are you'
  again()
  assert.deepEqual(notch.drawn, ['hello', 'how', 'are you'])
  assert.deepEqual(window.drawn, ['hello', 'how'])
})

test('a window opened in a pause shows who stands there, at the right size', () => {
  const { seen } = open(source('waiting')),
    window = place()
  seen.shows(window.it)
  assert.deepEqual(window.drawn, ['waiting'])
  assert.deepEqual(window.canvas, { width: 626, height: 1024 })
})

test('a camera that went off leaves the last picture', () => {
  const camera = { videoWidth: 1280, videoHeight: 720, label: 'you' },
    { seen, again } = open(camera),
    notch = place()
  seen.shows(notch.it)
  camera.videoWidth = 0
  again()
  assert.deepEqual(notch.drawn, ['you'])
  assert.deepEqual(notch.canvas, { width: 1280, height: 720 })
})
