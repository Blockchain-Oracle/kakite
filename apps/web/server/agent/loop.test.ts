// The turns, with a stand-in for the model that does what a real one does on its worst day.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { AgentPart } from '@app/core/agent/contract'
import { AGENT_MS, MOST_ROUNDS } from '@app/core/constants/agent'
import type { Thought } from '@app/core/mind/contract'
import { type Hands, type Item, newProgress, type Progress, type Said, takeTurns, takeUp } from './loop.ts'
import { openTurns } from './turns.ts'

type Answer = Thought
const TELL: Answer = { kind: 'tell', question: 'When is it?', text: 'At three.' }
const wants = (name: string, id = name): Said<Answer> => ({ items: [{ call: id }], call: { id, name, given: {} } })
const says = (answer?: Answer): Said<Answer> => ({ items: [{ said: answer?.kind }], answer })
const PAUSED = { turn: 'a-name-nobody-could-guess', step: 1 }
const asResult = (call: string, text: string): Item => ({ result: call, text })

type Setup = Partial<Omit<Hands<Answer>, 'model'>> & { script: readonly Said<Answer>[]; progress?: Progress; takesMs?: number }
/** Plays the script, and the last line of it for ever. Every call to the model is kept. */
async function play({ script, progress = newProgress([{ signed: 'x' }]), takesMs = 0, ...hands }: Setup) {
  const seen: { items: readonly Item[]; isLast: boolean; leftMs: number }[] = []
  let now = 0
  const parts: AgentPart[] = []
  const all: Hands<Answer> = {
    model: async (items, { isLast, leftMs }) => {
      seen.push({ items: [...items], isLast, leftMs })
      now += takesMs
      return script[Math.min(seen.length, script.length) - 1] as Said<Answer>
    },
    tool: async ({ name }) => (name === 'device' ? { need: { words: ['dentist'] } } : name === 'none' ? 'There is no such tool.' : { doing: { doing: 'looking', app: { slug: 'gmail', name: 'Gmail' } }, run: async () => `found by ${name}` }),
    finish: async (thought) => ({ thought }),
    pause: () => PAUSED,
    asResult,
    asNote: (text) => ({ note: text }),
    signal: new AbortController().signal,
    clock: () => now,
    ...hands,
  }
  for await (const part of takeTurns(progress, all)) parts.push(part)
  return { parts, seen, progress }
}
const last = (parts: readonly AgentPart[]) => parts.at(-1)
const kindOf = (part?: AgentPart) => (part?.part === 'thought' ? part.thought.kind : part?.part)

test('an answer at once needs one question to the model', async () => {
  const { parts, seen } = await play({ script: [says(TELL)] })
  assert.deepEqual(parts, [{ part: 'thought', thought: TELL }])
  assert.equal(seen.length, 1)
})

test('what it looked up goes back to it, and is said on screen before it is looked up', async () => {
  const { parts, seen } = await play({ script: [wants('find'), wants('look'), says(TELL)] })
  assert.deepEqual(parts.map(({ part }) => part), ['doing', 'doing', 'thought'])
  assert.deepEqual(seen[2]?.items.slice(1), [{ call: 'find' }, asResult('find', 'found by find'), { call: 'look' }, asResult('look', 'found by look')])
})

test('a tool that is not there is answered, never run and never shown', async () => {
  const { parts, seen } = await play({ script: [wants('none'), says(TELL)] })
  assert.deepEqual(parts.map(({ part }) => part), ['thought'])
  assert.deepEqual(seen[1]?.items.at(-1), asResult('none', 'There is no such tool.'))
})

test('one that never stops looking is told to answer, and then it is over', async () => {
  const { parts, seen } = await play({ script: [wants('look')] })
  assert.equal(seen.length, MOST_ROUNDS)
  assert.deepEqual(seen.map(({ isLast }) => isLast), [...Array(MOST_ROUNDS - 1).fill(false), true])
  assert.equal(kindOf(last(parts)), 'unfinished')
})

test('a slow one is stopped by the clock, with something to say', async () => {
  const { parts, seen } = await play({ script: [wants('look')], takesMs: 15_000 })
  assert.deepEqual(seen.map(({ leftMs }) => leftMs), [AGENT_MS, AGENT_MS - 15_000, AGENT_MS - 30_000])
  assert.equal(seen.at(-1)?.isLast, true)
  assert.equal(kindOf(last(parts)), 'unfinished')
})

test('a wrong answer is asked for once more with what was wrong, and never a third time', async () => {
  const tries: boolean[] = []
  const finish = async (_: Answer, isLastTry: boolean) => (tries.push(isLastTry), { wrong: 'It says "Friday".' })
  const { parts, seen } = await play({ script: [says(TELL)], finish })
  assert.deepEqual(tries, [false, true])
  assert.deepEqual(seen[1]?.items.at(-1), { note: 'It says "Friday".' })
  assert.equal(kindOf(last(parts)), 'unfinished')
})

test('an answer that is no answer is never shown as one', async () => {
  assert.equal(kindOf(last((await play({ script: [says(undefined)] })).parts)), 'unfinished')
})

test('a model that fails, fails: it is not tried again behind their back', async () => {
  let asked = 0
  const model = async () => (asked++, Promise.reject(new Error('no credit')))
  await assert.rejects(async () => {
    for await (const _ of takeTurns<Answer>(newProgress([]), { model, tool: async () => '', finish: async (thought) => ({ thought }), pause: () => undefined, asResult, asNote: (text) => ({ text }), signal: new AbortController().signal })) assert.fail()
  }, /no credit/)
  assert.equal(asked, 1)
})

test('it waits for the device, and goes on with everything it had', async () => {
  const first = await play({ script: [wants('look'), wants('device', 'call-2')] })
  assert.deepEqual(last(first.parts), { part: 'need', ...PAUSED, words: ['dentist'] })
  assert.equal(first.progress.waiting, 'call-2')
  takeUp(first.progress, { got: { lines: [] } }, { asResult, asPicked: (picked) => ({ picked }), asText: () => 'nothing fits' })
  const { parts, seen } = await play({ script: [says(TELL)], progress: first.progress })
  assert.deepEqual(seen[0]?.items.at(-1), asResult('call-2', 'nothing fits'))
  assert.ok(seen[0]?.items.some((item) => 'text' in item && item.text === 'found by look'))
  assert.equal(kindOf(last(parts)), 'tell')
  assert.equal(first.progress.rounds, 3)
})

test('asking the device over and over runs out like everything else', async () => {
  const progress = newProgress([])
  let rounds = 0
  for (;;) {
    const { parts } = await play({ script: [wants('device')], progress })
    if (kindOf(last(parts)) !== 'need') break
    takeUp(progress, { got: { lines: [] } }, { asResult, asPicked: (picked) => ({ picked }), asText: () => '' })
    assert.ok(++rounds <= MOST_ROUNDS)
  }
  assert.equal(rounds, MOST_ROUNDS)
})

test('a device it cannot wait for ends the turn with something to say', async () => {
  assert.equal(kindOf(last((await play({ script: [wants('device')], pause: () => undefined })).parts)), 'unfinished')
})

test('a question to them carries the way back', async () => {
  const ask: Answer = { kind: 'ask', question: 'Which Dana?', choices: ['Dana Lee', 'Dana Ortiz'] }
  const { parts } = await play({ script: [says(ask)] })
  assert.deepEqual(last(parts), { part: 'thought', thought: { ...ask, paused: PAUSED } })
})

const turnOf = (person: string, rounds = 1, items: object[] = []) => ({ person, progress: { items, rounds } })

test('a waiting turn is taken up once, by the one it waits for, at the step it is at', () => {
  const turns = openTurns(() => 0)
  const kept = turns.keep(turnOf('ada', 2))
  assert.ok(kept)
  assert.equal(turns.take(kept, 'sam'), undefined)
  assert.equal(turns.take({ ...kept, step: 1 }, 'ada'), undefined)
  assert.ok(turns.take(kept, 'ada'))
  assert.equal(turns.take(kept, 'ada'), undefined)
})

test('it does not wait for ever, nor for too many, nor for one that is too big', () => {
  let now = 0
  const turns = openTurns(() => now)
  const [first, ...others] = Array.from({ length: 4 }, () => turns.keep(turnOf('ada')))
  assert.ok(first && others[2])
  assert.equal(turns.take(first, 'ada'), undefined)
  assert.ok(turns.take(others[0] as typeof first, 'ada'))
  now = 121_000
  assert.equal(turns.take(others[2], 'ada'), undefined)
  assert.equal(turns.keep(turnOf('ada', 1, [{ text: 'x'.repeat(500_000) }])), undefined)
})
