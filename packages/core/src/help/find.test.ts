import assert from 'node:assert/strict'
import { test } from 'node:test'
import { findHelp } from './find.ts'

const ITEMS = [
  { id: 'camera', ask: 'The camera isn’t allowed.', text: 'Turn Camera on, then load the page again.' },
  { id: 'misread', ask: 'It read me wrong.', text: 'Press the words and change them, or sign it again.' },
  { id: 'calls', ask: 'Use it in a call', text: 'Open Calls, choose the call’s tab or your microphone. What they say is written.' },
  { id: 'captions', ask: 'Put English under a video', text: 'Choose a video you’ve signed. Check each line, then save it.' },
  { id: 'language', ask: 'Mandarlo en otro idioma', text: 'Elige el idioma debajo de la frase. Send it in another language. Press Another language under the sentence.' },
  { id: 'forget', ask: 'Delete what it knows', text: 'Open What you signed. Delete one line, one day, or everything.' },
]
const first = (wanted: string) => findHelp(ITEMS, wanted)[0]

test('nothing asked shows everything', () => assert.equal(findHelp(ITEMS, '  ').length, ITEMS.length))
test('one word, with or without its accent and capital', () => {
  assert.deepEqual(findHelp(ITEMS, 'CÁMERA'), ['camera'])
})
test('a whole question, the way it is signed', () => {
  assert.equal(first('How do I erase what I signed?'), 'forget')
  assert.equal(first('It got my name wrong. What can I do?'), 'misread')
  assert.equal(first('Can I use this in a Zoom meeting?'), 'calls')
  assert.equal(first('How can I add subtitles to my video?'), 'captions')
  assert.equal(first('I want to write in Spanish.'), 'language')
  assert.equal(first('My camera is not working.'), 'camera')
})
test('something else finds nothing', () => assert.deepEqual(findHelp(ITEMS, 'pineapple pizza'), []))
