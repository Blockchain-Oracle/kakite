import { FIRST_APPS, isOwn, type App, type MayDo } from '@kakite/core/apps'

// A logo belongs to one explicit app reference. The plain question goes to
// the same handler as signing. Neither route interprets markup in a message.
export type AppWord = { name: string; logo: string; punctuation: string }
export type Sentence = readonly (string | AppWord)[]
const names = new Map(FIRST_APPS.map(({ app, name }) => [app, name]))
const word = (logo: string, punctuation = ''): AppWord => ({ logo, name: names.get(logo)!, punctuation })
const plain = (parts: Sentence) => parts.map((p) => (typeof p === 'string' ? p : p.name + p.punctuation)).join('')

// These suggestions only read. A real contact or a task must come from the app.
const questions = new Map<string, Sentence>([
  ['gmail', ['What’s new in ', word('gmail', '?')]],
  ['googlecalendar', ['What do I have tomorrow on ', word('googlecalendar', '?')]],
  ['slack', ['Where was I mentioned in ', word('slack', '?')]],
  ['notion', ['Which ', word('notion'), ' pages did I edit recently?']],
  ['todoist', ['What do I still have to do in ', word('todoist'), ' today?']],
  ['googledrive', ['What’s new in my ', word('googledrive', '?')]],
  ['outlook', ['What’s new in ', word('outlook', '?')]],
  ['zoom', ['When is my next ', word('zoom'), ' meeting?']],
  ['googledocs', ['What did I edit most recently in ', word('googledocs', '?')]],
  ['trello', ['Which ', word('trello'), ' cards are due this week?']],
  ['dropbox', ['Which files in ', word('dropbox'), ' changed this week?']],
  ['canva', ['Which designs have I worked on in ', word('canva', '?')]],
])
const examples = new Map(Array.from(questions, ([slug, parts]) => [slug, plain(parts)]))
const calendarAndSlack = 'calendar+slack'
const hints = new Map(questions)
hints.set('gmail', ['Look in ', word('gmail', '.'), ' What’s new today?'])
hints.set(calendarAndSlack, ['What’s new in ', word('googlecalendar'), ' and ', word('slack', '?')])

// Renewal notices arrive two weeks before a connection actually expires.
export const usable = (app: App) => app.stands === 'works' && (!app.ends || Date.parse(app.ends) > Date.now())
export const questionFor = (slug: string) => examples.get(slug)
export const onPaper = (slug: string, text: string) => (slug === 'todoist' ? 'What do I still have to do today?' : text)

export function exampleFor(app: App, defaults: MayDo) {
  if (isOwn(app) || !usable(app) || (app.may.reads ?? defaults.reads) === 'never') return
  return questionFor(app.app)
}

// A multi-app example is a hint only. Try it stays bound to one account.
// Reevaluate every required connection when permissions or availability change.
export function cameraHints(apps: App[], defaults: MayDo) {
  const available = new Set(apps.filter((app) => exampleFor(app, defaults)).map((app) => app.app))
  const order = [...available]
  if (available.has('googlecalendar') && available.has('slack')) order.push(calendarAndSlack)
  return new Map(order.map((key) => [key, hints.get(key)!]))
}
