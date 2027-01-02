import { isOwn, usable, type App, type MayDo } from '@kakite/core/apps/app'

// These only read. A real contact or a task must come from the app.
const examples: Record<string, string> = {
  gmail: 'What’s new in Gmail?',
  googlecalendar: 'What do I have tomorrow on Google Calendar?',
  slack: 'Where was I mentioned in Slack?',
  notion: 'Which Notion pages did I edit recently?',
  todoist: 'What do I still have to do in Todoist today?',
  googledrive: 'What’s new in my Google Drive?',
  outlook: 'What’s new in Outlook?',
  zoom: 'When is my next Zoom meeting?',
  googledocs: 'What did I edit most recently in Google Docs?',
  trello: 'Which Trello cards are due this week?',
  dropbox: 'Which files in Dropbox changed this week?',
  canva: 'Which designs have I worked on in Canva?',
}

export const questionFor = (slug: string) => examples[slug]
export const onPaper = (slug: string, text: string) => (slug === 'todoist' ? 'What do I still have to do today?' : text)

export function exampleFor(app: App, defaults: MayDo) {
  if (isOwn(app) || !usable(app) || (app.may.reads ?? defaults.reads) === 'never') return
  return questionFor(app.app)
}
