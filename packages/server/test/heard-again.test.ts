// Rules 19 and 52: a sentence that isn't English goes to OpenAI once, as sound. OpenAI is played here, and what it costs them is counted for real.
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { RATE } from '@kakite/core/hearing/heights'
import { wavOf } from '@kakite/core/hearing/wav'
import { hearAgain, MOST_SOUND_BYTES } from '../src/ai/hear.ts'
import { db } from '../src/db/index.ts'
import { used } from '../src/db/schema.ts'
import { person } from './setup.ts'

const real = globalThis.fetch,
  asked: { path: string; model: unknown; name: string; fields: string[] }[] = []
let answers: () => Response = () => Response.json({})
globalThis.fetch = async (to, how) => {
  const url = new URL(String(to))
  if (url.hostname !== 'api.openai.com') return real(to, how)
  const form = how!.body as FormData
  asked.push({
    path: url.pathname,
    model: form.get('model'),
    name: (form.get('file') as File).name,
    fields: [...form.keys()],
  })
  return answers()
}
after(() => {
  globalThis.fetch = real
})
const aSound = async (seconds: number, rate = RATE) =>
    Buffer.from(await wavOf(new Float32Array(rate * seconds), rate).arrayBuffer()),
  spent = async () => (await db().select({ amount: used.amount }).from(used)).map(({ amount }) => amount)

test('the language comes with the words, only the sound is sent, and it costs what it is long', async () => {
  const who = { ...(await person()), test: false }
  answers = () => Response.json({ text: ' Necesito un día más. ', languages: [{ code: 'es' }] })
  assert.deepEqual(await hearAgain(who, await aSound(4)), { words: 'Necesito un día más.', language: 'es' })
  assert.deepEqual(asked, [
    {
      path: '/v1/audio/transcriptions',
      model: 'gpt-transcribe',
      name: 'sentence.wav',
      // Nobody is asked what they speak, and no name of anybody goes along.
      fields: ['model', 'file'],
    },
  ])
  assert.deepEqual(await spent(), [300])
})
test('two languages in one sentence count as the one that isn’t English, and English stays English', async () => {
  const who = { ...(await person()), test: false }
  answers = () => Response.json({ text: 'Okay, nos vemos.', languages: [{ code: 'en' }, { code: 'es' }] })
  assert.equal((await hearAgain(who, await aSound(2))).language, 'es')
  answers = () => Response.json({ text: 'I want to go home.', languages: [{ code: 'en' }] })
  assert.equal((await hearAgain(who, await aSound(2))).language, 'en')
  // It only heard a noise.
  answers = () => Response.json({ text: '' })
  assert.deepEqual(await hearAgain(who, await aSound(2)), { words: '' })
})
test('when it breaks, nothing is counted', async () => {
  const who = { ...(await person()), test: false }
  answers = () => Response.json({ error: { code: 'bad_request' } }, { status: 400 })
  await assert.rejects(hearAgain(who, await aSound(3)), { code: 'openai-down' })
  assert.deepEqual((await spent()).filter(Boolean), [])
})
test('only a sentence of ours goes on: nothing long, nothing else', async () => {
  const who = { ...(await person()), test: false },
    before = asked.length
  for (const file of [
    Buffer.alloc(MOST_SOUND_BYTES + 1),
    Buffer.from('a film'),
    Buffer.alloc(9_000, 'x'),
    await aSound(2, 44_100),
    await aSound(0),
  ])
    await assert.rejects(hearAgain(who, file), { code: 'not-understood' })
  assert.equal(asked.length, before)
})
