import assert from 'node:assert/strict'
import { test } from 'node:test'
import { appsFor, daysOf } from './questions.ts'

const TODAY = '2026-12-27' // A Sunday.

test('a question goes to the app it is about, and to no other', () => {
  const asked: Record<string, string[]> = {
    'Am I free on Friday at three?': ['calendar'],
    'What do I have tomorrow?': ['calendar'],
    "What's next?": ['calendar'],
    'What is on today?': ['calendar'],
    'Do I have a meeting this week?': ['calendar'],
    'Did anyone write to me?': ['mail'],
    'Did Sam reply?': ['mail'],
    'Any mail?': ['mail'],
    "What's waiting?": ['mail'],
    'Who needs an answer?': ['mail'],
    'Did Sam email me about the meeting?': ['calendar', 'mail'],
    // The notebook, the web or another person.
    'What did Ada say about Friday?': [],
    'What did I promise Ada?': [],
    'Is the library open on Friday?': [],
    'When does the bus leave?': [],
    'Are you coming tonight?': [],
    // Not questions.
    'Write Sam an email that I am sick': [],
    'I am free on Friday': [],
    'Put the dentist in my calendar': [],
    'Friday at three is fine': [],
  }
  for (const [signed, apps] of Object.entries(asked)) assert.deepEqual(appsFor(signed, TODAY), apps, signed)
})

test('only the days it is about', () => {
  assert.deepEqual(daysOf('Am I free on Friday at three?', TODAY), { from: '2027-01-01', to: '2027-01-01' })
  assert.deepEqual(daysOf('What do I have tomorrow?', TODAY), { from: '2026-12-28', to: '2026-12-28' })
  assert.deepEqual(daysOf('What did I have last Friday?', TODAY), { from: '2026-12-25', to: '2026-12-25' })
  assert.deepEqual(daysOf('What did I have on Friday?', TODAY), { from: '2026-12-25', to: '2027-01-01' })
  assert.deepEqual(daysOf("What's next?", TODAY), { from: TODAY, to: '2027-01-10' })
  assert.deepEqual(daysOf('Am I free Monday or Tuesday?', TODAY), { from: '2026-12-28', to: '2026-12-29' })
})
