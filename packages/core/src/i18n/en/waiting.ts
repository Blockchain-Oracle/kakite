import { MOST_NAMED } from '../lists.ts'

const PEOPLE = ['Nobody', 'One person', 'Two people', 'Three people', 'Four people', 'Five people', 'Six people', 'Seven people', 'Eight people']
const and = new Intl.ListFormat('en', { type: 'conjunction' })

/** Who wrote, what's on today, and letting it look there. */
export const en = {
  title: 'What’s waiting',
  /** "Three people wrote. Only Sam needs an answer." Everything there is to know, before anything is opened. */
  headline: (names: readonly string[], waiting: readonly string[]) => {
    const [first = ''] = names
    if (names.length === 0) return 'Nobody new wrote.'
    if (names.length === 1) return waiting.length === 0 ? `${first} wrote. No answer needed.` : `${first} wrote and needs an answer.`
    const wrote = `${PEOPLE[names.length] ?? names.length} wrote.`
    if (waiting.length === 0) return `${wrote} Nobody needs an answer.`
    if (waiting.length === names.length) return `${wrote} ${names.length === 2 ? 'Both need' : 'They all need'} an answer.`
    return `${wrote} ${waiting.length === 1 ? `Only ${waiting[0]} needs` : `${and.format(waiting)} need`} an answer.`
  },
  /** When it's only the calendar. */
  day: (many: number) => (many === 1 ? 'One thing on today.' : `${PEOPLE[many]?.replace(/ people$/, '') ?? many} things on today.`),
  today: 'Today',
  allDay: 'All day',
  more: (many: number) => `and ${many} more`,
  /** On the card for something new in the calendar. */
  alreadyOn: (what: string, time: string) => `You already have “${what}” at ${time}.`,
  answer: 'Answer',
  answerTo: (who: string) => `Answer ${who}`,
  open: 'Open it in Mail',
  /** Behind it is what they wrote. */
  others: (names: readonly string[]) => (names.length > MOST_NAMED ? `${names.length} others wrote too` : `${and.format(names)} wrote too`),
  looking: 'Looking in your mail',
  look: 'Look for new mail',
  lookedAt: (time: string) => `Looked at ${time}`,
  toMe: 'Sign it to me',
  failed: { closed: 'Mail isn’t open.', notAllowed: 'Your Mac won’t let Kakite look in Mail.', empty: 'Mail on this Mac has no account yet.', slow: 'Mail took too long to answer.', failed: 'Mail didn’t answer.', sorting: 'We couldn’t see who needs an answer just now.' },
  again: 'Try again',
  notOpened: 'Mail didn’t open that one.',
  /** Offered where it would have helped, and in the settings. */
  apps: {
    title: 'Your apps',
    calendar: {
      name: 'Look in my calendar',
      off: 'That may be in your calendar.',
      body: 'So it can say what’s on, and if you’re free. What fits your question goes to OpenAI with it, and we don’t keep it.',
      failed: 'Your calendar didn’t open.',
    },
    mail: {
      name: 'Look in Mail',
      off: 'That may be in your mail.',
      body: 'To see who needs an answer, once a day and when you ask. The newest messages from people go to OpenAI, and we don’t keep them. It never sends or deletes one.',
      failed: 'Mail didn’t answer.',
      only: 'This is the Mail app on your Mac. It can’t see mail you only open in a browser.',
    },
    turnOn: 'Turn it on',
    asking: 'Your Mac is asking you',
    refused: 'Your Mac hasn’t allowed it yet.',
    openPane: 'Open your Mac’s settings',
    empty: 'Mail on this Mac has no account yet. Add yours there first.',
    openMail: 'Open Mail',
    notOn: 'That didn’t work. Try again.',
  },
}
