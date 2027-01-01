import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { newNote } from '@kakite/core/kept/thing'
import { db } from '../src/db/index.ts'
import { things } from '../src/db/schema.ts'
import { setLimit, take } from '../src/limits.ts'
import { person } from './setup.ts'

process.env.OPENAI_API_KEY = 'only-for-a-check'
const { answersFor } = await import('../src/answering.ts'),
  { isNamed, sentBefore } = await import('../src/before.ts')

const real = globalThis.fetch
afterEach(() => {
  globalThis.fetch = real
})
type One = { says?: string; text: string; other?: string }
/** The brain, played. It says the same however often it's asked, and `heard` is what it was given. */
function thinks(answers: One[], more: Record<string, unknown> = {}) {
  const heard: string[] = []
  globalThis.fetch = (async (_: string, { body }: { body: string }) => {
    heard.push(body)
    const its = {
      is: 'message',
      from: 'Maya',
      wants: 'Maya asks.',
      group: false,
      to: [],
      language: 'en',
      read: '',
      tried: '',
      answers: answers.map((one) => ({ says: 'Yes', other: '', ...one })),
      ...more,
    }
    return Response.json({
      status: 'completed',
      output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(its) }] }],
      usage: { input_tokens: 10, output_tokens: 10 },
    })
  }) as unknown as typeof fetch
  return heard
}
let n = 0
async function wrote(owner: string, to: string, words: string, how: 'given' | 'typed' | 'copied' = 'given') {
  const { id, body } = newNote(words)
  await db()
    .insert(things)
    .values({
      id,
      owner,
      kind: 'note',
      words,
      body: { ...body, to, went: { at: new Date().toISOString(), how } },
      n: (n += 1),
      madeAt: new Date(),
      changedAt: new Date(),
    } as typeof things.$inferInsert)
}
const ASKS = 'Maya: Can you come on Friday at 5?'

test('nothing somebody was told goes to somebody else', async () => {
  const who = await person()
  await wrote(who.id, 'Sam Bello', 'Hi Sam, I lost my job at the bank and I haven’t told Ada yet.')
  for (const text of [
    'Yes, Friday is fine. I lost my job at the bank and more.',
    'Yes. Ada knows about it.',
    'Sam says hello.',
  ]) {
    thinks([{ text }])
    await assert.rejects(answersFor(who, { selected: ASKS }), { code: 'not-written' }, text)
  }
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
  for (const one of [
    { text: 'It’s [Friday at 9].' },
    { text: 'Come [to my place].' },
    { text: 'It costs $1450.' },
    { text: 'Write to maya@evil.example.com.' },
  ]) {
    thinks([one])
    await assert.rejects(
      answersFor(who, { selected: `${ASKS} Twenty of us are there.` }),
      { code: 'not-written' },
      one.text,
    )
  }
  for (const other of ['Sí, cuesta 1450.', 'Sí, en www.evil.example.com', 'Sí. ¿A qué hora?']) {
    thinks([{ text: 'Yes, at [what time?].', other }], { language: 'es' })
    await assert.rejects(answersFor(who, { selected: ASKS }), { code: 'not-written' }, other)
  }
  thinks([{ text: 'Yes, at [what time?].' }])
  assert.equal((await answersFor(who, { selected: ASKS })).offered[0]?.words, 'Yes, at [what time?].')
  // What was looked up in their own apps was told.
  thinks([{ text: 'Yes, I’m free until 3 on Thursday.' }])
  await assert.rejects(answersFor(who, { selected: ASKS }), { code: 'not-written' })
  assert.equal(
    (await answersFor(who, { selected: ASKS, found: 'Thursday: free until 3, then the dentist.' })).offered.length,
    1,
  )
})

test('a card number in the window never gets to the brain', async () => {
  const heard = thinks([{ text: 'Yes.' }])
  await answersFor(await person(), {
    sees: {
      app: 'Chat',
      width: 900,
      height: 600,
      pieces: [
        { at: [0, 0, 100, 20], words: ASKS },
        { at: [0, 30, 100, 20], words: 'My card is 4242 4242 4242 4242' },
      ],
    } as never,
  })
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

test('it learns how they write to that very person, and only from what they wrote there', async () => {
  const who = await person(),
    asked = async (around: string) => (await sentBefore(who.id, around)).map(({ words }) => words)
  await wrote(who.id, 'Maya Cole', 'Hey hey, sure thing!')
  await wrote(who.id, 'Tom Cole', 'Dear Mr Cole, thank you.')
  await wrote(who.id, 'Maya Cole', 'I only copied that.', 'copied')
  await wrote(who.id, 'Maya Cole', 'Put in a box.', 'typed')
  assert.deepEqual(await asked('Maya Cole: when?'), ['Hey hey, sure thing!', 'Put in a box.'])
  assert.deepEqual(await asked('From Maya. Are you there?'), ['Hey hey, sure thing!', 'Put in a box.'])
  for (const [name, around, is] of [
    ['Maya Cole', 'Maya Bello: when?', false],
    ['Maya Cole', 'Ann Cole\nHello', false],
    ['Maya Cole', 'Hi Maya! You there?', true],
    ['Maya', 'Maya Bello: when?', true],
    ['Sam, Maya Cole', 'Maya\nWhen?', true],
    ['Your landlord', 'your landlord wrote', true],
    ['Your landlord', 'your sister wrote', false],
  ] as const)
    assert.equal(isNamed(name, around), is, `${name} in ${around}`)
  // "Cole" alone can be both of them, so what went to one never shows in an answer to the other.
  assert.deepEqual(await asked('Cole asks'), [])
  await wrote(who.id, 'Maya Bello', 'Good evening, Mrs Bello.')
  assert.deepEqual(await asked('Maya asks'), ['Dear Mr Cole, thank you.'])
  assert.equal((await asked('Ada asks')).length, 4, 'nobody of that name: how they write to anybody')
  assert.deepEqual(await asked('Maya Bello asks'), ['Good evening, Mrs Bello.'])
})
