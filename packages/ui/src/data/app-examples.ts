import { isOwn, type App, type MayDo } from '@kakite/core/apps'

// Examples only read. Never invent a contact or a task from a demo.
const questions = new Map([
  ['gmail', 'What’s new in Gmail?'],
  ['googlecalendar', 'What do I have tomorrow on Google Calendar?'],
  ['slack', 'Where was I mentioned in Slack?'],
  ['notion', 'Which Notion pages did I edit recently?'],
  ['todoist', 'What do I still have to do in Todoist today?'],
  ['googledrive', 'What’s new in my Google Drive?'],
  ['outlook', 'What’s new in Outlook?'],
  ['zoom', 'When is my next Zoom meeting?'],
  ['googledocs', 'What did I edit most recently in Google Docs?'],
  ['trello', 'Which Trello cards are due this week?'],
  ['dropbox', 'Which files in Dropbox changed this week?'],
  ['canva', 'Which designs have I worked on in Canva?'],
])

// Renewal notices arrive two weeks before a connection actually expires.
export const usable = (app: App) => app.stands === 'works' && (!app.ends || Date.parse(app.ends) > Date.now())
export const questionFor = (slug: string) => questions.get(slug)
// The sheet already names the selected app. The camera prompt stands
// on its own so it includes the name and places the logo beside it.
export const onPaper = (slug: string, text: string) => slug === 'todoist' ? 'What do I still have to do today?' : text
export const inCamera = (slug: string, text: string) => slug === 'gmail' ? 'Look in Gmail. What’s new today?' : text

export function exampleFor(app: App, defaults: MayDo) {
  if (isOwn(app) || !usable(app) || (app.may.reads ?? defaults.reads) === 'never') return
  return questionFor(app.app)
}
