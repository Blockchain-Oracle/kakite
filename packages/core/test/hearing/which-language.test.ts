// Rule 19: it notices by itself that somebody doesn't speak English. What was written down here came from the Mac, 31 December 2026.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { RATE } from '../../src/hearing/heights.ts'
import { secondsIn, wavOf } from '../../src/hearing/wav.ts'
import { isInEnglish } from '../../src/hearing/which-language.ts'
import { asLanguage, languageName } from '../../src/languages.ts'

test('ordinary English is English, and what other languages sound like in English words isn’t', () => {
  for (const words of ['I can come at four tomorrow.', 'Did you take your medicine this morning?'])
    assert.equal(isInEnglish({ words, sure: 0.9 }), true, words)
  for (const words of ['necesito on dia mas para', 'je ne sais pas quoi faire'])
    assert.equal(isInEnglish({ words, sure: 0.9 }), false, words)
  // The right words by chance, and it was far from sure.
  assert.equal(isInEnglish({ words: 'I can come at four tomorrow.', sure: 0.4 }), false)
})
test('a few words say nothing about a language, so they go with the sentence before', () => {
  assert.equal(isInEnglish({ words: 'Sí, claro', sure: 0.2 }), true)
  assert.equal(isInEnglish({ words: 'Thank you', sure: 0.9 }, true), false)
})

test('a sound goes out as a file everybody can open, and its size says how long it is', async () => {
  const file = wavOf(new Float32Array(RATE * 2).fill(2), RATE),
    bytes = new DataView(await file.arrayBuffer())
  assert.equal(secondsIn(file.size, RATE), 2)
  assert.equal(bytes.getUint32(24, true), RATE)
  assert.equal(bytes.getInt16(44, true), 32_767)
})

test('a language has a name also where Chrome has none for it', () => {
  assert.equal(languageName('es'), 'Spanish')
  assert.equal(languageName('es-MX'), 'Mexican Spanish')
  assert.equal(languageName('pcm'), 'Nigerian Pidgin')
  assert.equal(asLanguage('not one'), undefined)
})
