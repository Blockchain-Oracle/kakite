import assert from 'node:assert/strict'
import { test } from 'node:test'
import { en } from '../i18n/en/connected.ts'
import { fr } from '../i18n/fr/connected.ts'
import { labelIn, titleIn } from './said.ts'

test('an everyday label is said plainly, in their language', () => {
  assert.deepEqual(labelIn('Recipient email', en.said), { text: 'To', isTheirs: false })
  assert.deepEqual(labelIn('Start time', fr.said), { text: 'Début', isTheirs: false })
})
test('a label nobody knows keeps the app’s own words', () => assert.deepEqual(labelIn('Sprint goal', fr.said), { text: 'Sprint goal', isTheirs: true }))
test('a title is what’s done, to what', () => {
  assert.equal(titleIn('Send email', 'Gmail', en.said).text, 'Send an email')
  assert.equal(titleIn('Reply to email thread', 'Gmail', fr.said).text, 'Répondre à un e-mail')
  assert.equal(titleIn('Change event', 'Google Calendar', en.said).text, 'Change an event')
  assert.equal(titleIn('Create Notion page', 'Notion', fr.said).text, 'Créer une page')
  assert.equal(titleIn('Create a task', 'Todoist', en.said).text, 'Create a task')
})
test('a title with more in it than that is left alone', () => {
  for (const title of ['Add user to group', 'Create webhook', 'Send email to all contacts', 'Archive']) assert.deepEqual(titleIn(title, 'Slack', en.said), { text: title, isTheirs: true })
})
