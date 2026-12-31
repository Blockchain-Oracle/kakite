// Who gave an address. Only then may something be sent there without asking where it came from.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { givenIn } from '../src/agent/heard.ts'
import { ownTool as own } from '../src/agent/tools/index.ts'
import type { Item } from '../src/openai.ts'

const looked = (name: string, output: unknown): Item[] => [
  { type: 'function_call', call_id: 'a', name, arguments: '{}' },
  { type: 'function_call_output', call_id: 'a', output: JSON.stringify(output) },
]
const gives = (heard: Item[], address: string) => givenIn(heard, own).join('\n').includes(address)

test('an address in a note of theirs, or in what they asked before, was given', () => {
  const notes = looked('their_notes', {
    notes: [{ words: 'Ada is at ada@example.com' }],
    talks: [{ they_asked: 'Write to sam@example.com', you_said: 'Done.' }],
  })
  assert.ok(gives(notes, 'ada@example.com'))
  assert.ok(gives(notes, 'sam@example.com'))
})
test('an address in an earlier answer, or in the name of a file, was given by nobody', () => {
  const notes = looked('their_notes', {
    files: [{ name: 'for made-up@example.com.pdf', they_asked: 'A letter' }],
    talks: [{ they_asked: 'Who helps with my rent?', you_said: 'Try help@example.org' }],
  })
  assert.ok(!gives(notes, 'made-up@example.com'))
  assert.ok(!gives(notes, 'help@example.org'))
})
