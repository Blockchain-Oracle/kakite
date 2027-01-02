// What lies on somebody's computer and isn't theirs to find (rule 13).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { asFolder, isTheirFile } from '../../src/files/where.ts'

test('what an app or a tool put there for itself isn’t theirs, and a folder called Build can be', () => {
  for (const inside of [['Downloads'], ['Documents', 'House', 'Build'], ['iCloud', 'Work']])
    assert.ok(isTheirFile(inside, 'Plan.pdf'), inside.join('/'))
  for (const inside of [
    ['dev', 'site', 'node_modules', 'left'],
    ['Pictures', 'Photos Library.photoslibrary', 'originals'],
    ['Documents', '.cache'],
    ['Downloads', 'Thing.app', 'Contents'],
  ])
    assert.ok(!isTheirFile(inside, 'Plan.pdf'), inside.join('/'))
  assert.ok(!isTheirFile(['Downloads'], '.hidden.pdf'))
})

test('a folder as people say it, without an address in it', () => {
  assert.equal(asFolder('com~apple~CloudDocs'), 'iCloud Drive')
  assert.equal(asFolder('GoogleDrive-somebody@example.com'), 'Google Drive')
  assert.equal(asFolder('OneDrive-Personal'), 'OneDrive')
  assert.equal(asFolder('Downloads'), 'Downloads')
})
