import assert from 'node:assert/strict'
import { test } from 'node:test'
import { faceFrame } from './framing.ts'

test('a small picture is cut from whole pixels inside the film, whatever its size', () => {
  const films = [[960, 720], [1920, 1080], [1080, 1920], [576, 1024], [480, 854], [718, 1280], [464, 848], [321, 713], [16, 9]]
  for (const [width = 0, height = 0] of films) {
    const cut = faceFrame({ width, height }, { width: 160, height: 120 })
    assert.ok(Object.values(cut).every((side) => Number.isInteger(side) && side >= 0), `${width}×${height}`)
    assert.ok(cut.left + cut.width <= width && cut.top + cut.height <= height && cut.width > 0 && cut.height > 0, `${width}×${height}`)
  }
})
