import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { eq } from 'drizzle-orm'
import { db } from '../src/db/index.ts'
import { cards } from '../src/db/schema.ts'
import { fault, now, waiting } from './card-ready.ts'

process.env.OPENAI_API_KEY = 'only-for-a-check'
const { inOtherWords } = await import('../src/cards/tone.ts')

const real = globalThis.fetch
afterEach(() => {
  globalThis.fetch = real
})
/** The writer, played: one answer after the other, and the last one again and again. */
function writes(...all: { text: string; language?: string; english?: string }[]) {
  const heard: string[] = []
  globalThis.fetch = (async (_: string, { body }: { body: string }) => {
    const its = { language: 'en', english: '', ...all[Math.min(heard.length, all.length - 1)] }
    heard.push(body)
    return Response.json({
      status: 'completed',
      output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(its) }] }],
      usage: { input_tokens: 10, output_tokens: 10 },
    })
  }) as unknown as typeof fetch
  return heard
}
const COLD = 'I can’t on Saturday. I have to work.',
  WARM = 'Thank you for asking! I’m sorry, I can’t on Saturday. I have to work.',
  SHORT = 'Thank you! I’m sorry, I can’t on Saturday.',
  place = { asked: 'My brother cooks on Saturday at seven. Are you coming?' }
const daniel = (words = COLD) => waiting({ words, place })

test('warmer, then shorter, and the arrow goes one step back each time', async () => {
  const { person: id, mine, card } = await daniel(),
    who = { id, guest: false },
    heard = writes({ text: WARM }, { text: SHORT })
  const [warm] = await inOtherWords(who, { id: card.id, print: card.print, way: 'warmer' })
  assert.equal(warm!.words, WARM)
  assert.notEqual(warm!.print, card.print)
  assert.match(heard[0]!, /My brother cooks/)
  assert.deepEqual(
    warm!.ways?.map(({ way, words }) => [way, words]),
    [
      ['yours', COLD],
      ['warmer', WARM],
    ],
  )
  assert.equal(warm!.answers, undefined)
  const [short] = await inOtherWords(who, { id: card.id, print: warm!.print, way: 'shorter' })
  assert.deepEqual(
    short!.ways?.map(({ way }) => way),
    ['yours', 'warmer', 'shorter'],
  )
  const [back] = await mine.do({ do: 'change', id: card.id, print: short!.print, words: WARM })
  assert.equal(back!.words, WARM)
  assert.equal(back!.ways?.length, 3)
  const [yours] = await mine.do({ do: 'change', id: card.id, print: back!.print, words: COLD })
  assert.equal(yours!.print, card.print)
  // From their own again, what was made from the warm one goes.
  writes({ text: 'I can’t on Saturday.' })
  const [other] = await inOtherWords(who, { id: card.id, print: yours!.print, way: 'shorter' })
  assert.deepEqual(
    other!.ways?.map(({ way }) => way),
    ['yours', 'shorter'],
  )
})
test('when it says something else, it’s asked once more, and then theirs stays', async () => {
  const { person: id, card } = await daniel(),
    asked = { id: card.id, print: card.print, way: 'warmer' as const },
    maybe = { text: 'Thank you! Maybe another time, I can’t on Saturday. I have to work.' }
  const heard = writes(maybe, { text: WARM })
  assert.equal((await inOtherWords({ id, guest: false }, asked))[0]!.words, WARM)
  assert.match(heard[1]!, /another time/i)

  const other = await daniel()
  writes(maybe)
  await assert.rejects(
    inOtherWords({ id: other.person, guest: false }, { id: other.card.id, print: other.card.print, way: 'warmer' }),
    fault('not-written'),
  )
  assert.equal((await now(other.card.id)).words, COLD)
})
test('nobody reads a password, a gap is filled first, and only a card that waits is changed', async () => {
  const heard = writes({ text: WARM })
  const fails = async (
    its: Awaited<ReturnType<typeof daniel>>,
    code: string,
    print = its.card.print,
    id = its.person,
  ) => assert.rejects(inOtherWords({ id, guest: false }, { id: its.card.id, print, way: 'warmer' }), fault(code))
  await fails(await daniel('The wifi password is sunflower.'), 'not-written')
  await fails(await daniel('I can’t. Can we say [what time?]?'), 'card-gap')
  await fails(await daniel(), 'card-changed', 'another')
  const theirs = await daniel(),
    somebody = await daniel()
  await fails(theirs, 'not-yours', undefined, somebody.person)
  await db().update(cards).set({ stands: 'sending' }).where(eq(cards.id, theirs.card.id))
  await fails(theirs, 'card-changed')
  await fails(await waiting({ place: { fixed: true } }), 'card-changed')
  assert.equal(heard.length, 0)
})
test('with answers to pick from it’s a change in that answer, and in another language the English lies with it', async () => {
  const its = await waiting({
    words: COLD,
    answers: [
      { says: 'No', words: COLD },
      { says: 'Yes', words: 'I’ll come.' },
    ],
  })
  writes({ text: WARM })
  const [card] = await inOtherWords(
    { id: its.person, guest: false },
    { id: its.card.id, print: its.card.print, way: 'warmer' },
  )
  assert.deepEqual([card!.ways, card!.answers?.map(({ words }) => words)], [undefined, [WARM, 'I’ll come.']])

  const es = await daniel('No puedo el sábado. Tengo que trabajar.')
  writes({ text: '¡Gracias por invitarme! No puedo el sábado. Tengo que trabajar.', language: 'es', english: WARM })
  const [spanish] = await inOtherWords(
    { id: es.person, guest: false },
    { id: es.card.id, print: es.card.print, way: 'warmer' },
  )
  assert.equal(spanish!.ways?.[1]?.english, WARM)
  // They type in it, and the English said what stood there before.
  const [typed] = await es.mine.do({
    do: 'change',
    id: es.card.id,
    print: spanish!.print,
    words: '¡Gracias! No puedo.',
  })
  assert.deepEqual(typed!.ways?.[1], { way: 'warmer', words: '¡Gracias! No puedo.' })
})
