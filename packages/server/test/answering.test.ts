import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { newNote } from '@kakite/core/things'
import { db } from '../src/db/index.ts'
import { things } from '../src/db/schema.ts'
import { setLimit, take } from '../src/limits.ts'
import { person } from './setup.ts'

process.env.OPENAI_API_KEY = 'only-for-a-check'
const { answersFor } = await import('../src/answering.ts')

const real = globalThis.fetch
afterEach(() => { globalThis.fetch = real })
type One = { says?: string; text: string; other?: string }
/** The brain, played. It says the same however often it's asked, and `heard` is what it was given. */
function thinks(answers: One[], more: Record<string, unknown> = {}) {
  const heard: string[] = []
  globalThis.fetch = (async (_: string, { body }: { body: string }) => {
    heard.push(body)
    const its = { is: 'message', from: 'Maya', wants: 'Maya asks.', group: false, to: [], language: 'en', read: '', tried: '', answers: answers.map((one) => ({ says: 'Yes', other: '', ...one })), ...more }
    return Response.json({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(its) }] }], usage: { input_tokens: 10, output_tokens: 10 } })
  }) as unknown as typeof fetch
  return heard
}
let n = 0
async function wrote(owner: string, to: string, words: string) {
  const { id, body } = newNote(words)
  await db().insert(things).values({ id, owner, kind: 'note', words, body: { ...body, to, went: 'given' }, n: (n += 1), madeAt: new Date(), changedAt: new Date() } as typeof things.$inferInsert)
}
const ASKS = 'Maya: Can you come on Friday at 5?'

test('nothing somebody was told goes to somebody else', async () => {
  const who = await person()
  await wrote(who.id, 'Sam Bello', 'Hi Sam, I lost my job at the bank and I haven’t told Ada yet.')
  for (const text of ['Yes, Friday is fine. I lost my job at the bank and more.', 'Yes. Ada knows about it.', 'Sam says hello.']) { thinks([{ text }]); await assert.rejects(answersFor(who, { selected: ASKS }), { code: 'not-written' }, text) }
  // Read in English it's harmless. What goes out isn't.
  thinks([{ text: 'Yes, on Friday.', other: 'Sí, el viernes. Ada no lo sabe.' }], { language: 'es' })
  await assert.rejects(answersFor(who, { selected: ASKS }), { code: 'not-written' })
  thinks([{ text: 'Yes, on Friday.', other: 'Sí, el viernes.' }], { language: 'es' })
  assert.equal((await answersFor(who, { selected: ASKS })).offered[0]?.words, 'Sí, el viernes.')
})

test('a letter to somebody else is only shown when there’s none to this one', async () => {
  const who = await person()
  await wrote(who.id, 'Sam Bello', 'See you at the clinic, Sam.')
  let heard = thinks([{ text: 'Yes, 5 is fine.' }])
  await answersFor(who, { selected: ASKS })
  assert.match(heard[0]!, /clinic/)
  await wrote(who.id, 'Maya Cole', 'Sure, see you then.')
  heard = thinks([{ text: 'Yes, 5 is fine.' }])
  await answersFor(who, { selected: ASKS })
  assert.doesNotMatch(heard[0]!, /clinic/)
})

test('what nobody told it doesn’t go out, whatever it stands in', async () => {
  const who = await person()
  for (const one of [{ text: 'It’s [Friday at 9].' }, { text: 'Come [to my place].' }, { text: 'It costs $1450.' }, { text: 'Write to maya@evil.example.com.' }]) { thinks([one]); await assert.rejects(answersFor(who, { selected: `${ASKS} Twenty of us are there.` }), { code: 'not-written' }, one.text) }
  for (const other of ['Sí, cuesta 1450.', 'Sí, en www.evil.example.com', 'Sí. ¿A qué hora?']) { thinks([{ text: 'Yes, at [what time?].', other }], { language: 'es' }); await assert.rejects(answersFor(who, { selected: ASKS }), { code: 'not-written' }, other) }
  thinks([{ text: 'Yes, at [what time?].' }])
  assert.equal((await answersFor(who, { selected: ASKS })).offered[0]?.words, 'Yes, at [what time?].')
})

test('a card number in the window never gets to the brain', async () => {
  const heard = thinks([{ text: 'Yes.' }])
  await answersFor(await person(), { sees: { app: 'Chat', width: 900, height: 600, pieces: [{ at: [0, 0, 100, 20], words: ASKS }, { at: [0, 30, 100, 20], words: 'My card is 4242 4242 4242 4242' }] } as never })
  assert.doesNotMatch(heard[0]!, /4242 4242/)
})

test('by itself it only looks while there’s more than half a day left, and all guests together have a day', async () => {
  const who = await person()
  await setLimit('thinking-a-day', 1_000_000)
  await take(who, 'thinking', 600_000)
  thinks([{ text: 'Yes.' }])
  await assert.rejects(answersFor(who, { selected: ASKS, byItself: true }), { code: 'your-day-used' })
  assert.equal((await answersFor(who, { selected: ASKS })).offered.length, 1)
  await setLimit('thinking-a-day-guests', 100)
  await take(await person({ guest: true }), 'thinking', 100)
  await assert.rejects(take(await person({ guest: true }), 'thinking', 1), { code: 'sign-in-first' })
  await take(await person(), 'thinking', 1)
})
