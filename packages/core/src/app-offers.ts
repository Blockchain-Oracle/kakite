// The only data shared between the foreground observer and an introduction
// is a catalogue key. The local illustrations work offline.
import { FIRST_APPS } from './apps.ts'

const missed = 'What did I miss?'
export const examples = {
  gmail: 'Which emails need an answer?',
  discord: missed,
  slack: missed,
  notes: 'Sign, and I write it here.',
  googlecalendar: 'What do I have tomorrow?',
  googledocs: 'Sign, and I write it here.',
  notion: 'Which pages did I edit recently?',
  todoist: 'What’s left today?',
  outlook: 'Which emails need an answer?',
} as const
export type Example = keyof typeof examples
export const introName = (app: Example) =>
  FIRST_APPS.find((item) => item.app === app)?.name ?? (app === 'notes' ? 'Notes' : 'Discord')
export const isExample = (id: string): id is Example => Object.hasOwn(examples, id)
export const bundles: Record<string, Example> = {
  'com.apple.Notes': 'notes',
  'com.hnc.Discord': 'discord',
  'com.tinyspeck.slackmacgap': 'slack',
  'notion.id': 'notion',
  'com.todoist.mac.Todoist': 'todoist',
}
export const sites: Record<string, Example> = {
  'mail.google.com': 'gmail',
  'calendar.google.com': 'googlecalendar',
  'docs.google.com': 'googledocs',
  'app.slack.com': 'slack',
  'discord.com': 'discord',
  'www.notion.so': 'notion',
  'app.todoist.com': 'todoist',
  'outlook.live.com': 'outlook',
  'outlook.office.com': 'outlook',
}
export const browsers = [
  'com.google.Chrome',
  'com.apple.Safari',
  'org.mozilla.firefox',
  'app.zen-browser.zen',
  'com.microsoft.edgemac',
  'company.thebrowser.Browser',
  'com.brave.Browser',
]
