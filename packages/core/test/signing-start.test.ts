import assert from 'node:assert/strict'
import { test } from 'node:test'
import { openSent } from '../src/signing/sent.ts'
import type { Picture } from '../src/signing/picture.ts'

// The first sign can end and close the camera before WebRTC connects.
// Only what was signed may reach the line, exactly once, after it is ready.
test('a closed camera can start the encoder without sending the room or losing the first sign', async (t) => {
  let paint!: (at: number) => void,
    at = 0,
    drawn = 'empty'
  const frames: string[] = []
  const track = {
    requestFrame() {
      frames.push(drawn)
    },
    stop() {},
  }
  const canvas = {
    getContext: () => ({
      clearRect() {
        drawn = 'blank'
      },
      drawImage(frame: { label: string }) {
        drawn = frame.label
      },
    }),
    captureStream: () => ({ getVideoTracks: () => [track] }),
  }
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => canvas } })
  Object.defineProperty(globalThis, 'createImageBitmap', {
    configurable: true,
    value: async (file: Blob) => ({ label: await file.text(), close() {} }),
  })
  t.after(() => {
    Reflect.deleteProperty(globalThis, 'document')
    Reflect.deleteProperty(globalThis, 'createImageBitmap')
  })
  const picture = {
    size: { width: 640, height: 480 },
    canvas: { toBlob: (ready: BlobCallback) => ready(new Blob([String(at)])) },
    painted: (listen: typeof paint) => {
      paint = listen
      return () => {}
    },
  } as unknown as Picture
  const video = openSent(picture, true)
  try {
    paint((at = 99))
    video.from(100)
    video.signing(100)
    paint((at = 101))
    paint((at = 102))
    video.still(103)
    assert.deepEqual(frames, [])
    video.prime()
    video.prime()
    assert.deepEqual(frames, ['blank', 'blank'])
    assert.equal(video.count, 0)
    video.ready()
    await video.reached(103)
    video.prime()
    assert.deepEqual(frames, ['blank', 'blank', '101', '102'])
    assert.equal(video.count, 2)

    // A reconnect in Talk can finish before the detector sees the sign.
    video.again()
    paint((at = 200))
    video.ready()
    paint((at = 201))
    assert.equal(frames.length, 4)
    video.signing(200)
    video.still(202)
    await video.reached(202)
    assert.deepEqual(frames.slice(4), ['200', '201'])
  } finally {
    video.close()
  }
})
