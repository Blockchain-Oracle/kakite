import type { SaidWords } from '../../connected/said.ts'
import type { Origin, Press, Went } from '../../connected/act.ts'
import type { Ending } from '../../connected/contract.ts'

/** The card for something about to happen in one of their apps, and the page where they connect them. */
export const en = {
  /** Everyday words of theirs, in ours. */
  said: {
    labels: { to: 'To', subject: 'Subject', message: 'Message', text: 'Text', title: 'Title', name: 'Name', description: 'Description', starts: 'Starts', ends: 'Ends', due: 'Due', place: 'Place', people: 'People', notes: 'Notes', comment: 'Comment', priority: 'Priority', status: 'Status', type: 'Type', link: 'Link', color: 'Color', phone: 'Phone', email: 'Email', channel: 'Channel', calendar: 'Calendar', conversation: 'Conversation', list: 'List', project: 'Project', folder: 'Folder', file: 'File', labels: 'Labels', assignee: 'For', language: 'Language', timezone: 'Time zone', allDay: 'All day', lasts: 'Lasts', copy: 'Copy to', hiddenCopy: 'Hidden copy to', event: 'Event', task: 'Task', page: 'Page', document: 'Document', team: 'Team', group: 'Group', address: 'Address', caption: 'Caption', signature: 'With your signature', isIn: 'Goes in' },
    deeds: { send: 'Send', reply: 'Reply to', forward: 'Forward', create: 'Create', add: 'Add', change: 'Change', upload: 'Upload', post: 'Post', move: 'Move', share: 'Share' },
    things: { email: 'an email', message: 'a message', event: 'an event', task: 'a task', comment: 'a comment', page: 'a page', note: 'a note', document: 'a document', folder: 'a folder', file: 'a file', post: 'a post', issue: 'an issue', project: 'a project', contact: 'a contact', list: 'a list', card: 'a card', channel: 'a channel', reminder: 'a reminder', draft: 'a draft', ticket: 'a ticket', playlist: 'a playlist', meeting: 'a meeting', video: 'a video', image: 'a picture' },
  } satisfies SaidWords,
  card: {
    press: { send: 'Send it', add: 'Add it', change: 'Change it', do: 'Do it' } satisfies Record<Press, string>,
    pressing: { send: 'Sending it', add: 'Adding it', change: 'Changing it', do: 'Doing it' } satisfies Record<Press, string>,
    done: { send: 'It’s sent.', add: 'It’s added.', change: 'It’s changed.', do: 'It’s done.' } satisfies Record<Press, string>,
    again: { send: 'Send it again', add: 'Add it again', change: 'Change it again', do: 'Do it again' } satisfies Record<Press, string>,
    openIn: (app: string) => `Open it in ${app}`,
    lookIn: (app: string) => `Look in ${app}`,
    /** Under a value they didn't sign. With pieces, only those weren't. */
    from: {
      screen: () => 'From your screen',
      memory: () => 'From what you kept',
      app: (pieces, apps = 'your apps') => (pieces ? `Taken from ${apps}: ${pieces}` : `Found in ${apps}`),
      nowhere: (pieces) => (pieces ? `You didn’t sign ${pieces}` : 'You didn’t sign this'),
    } satisfies Record<Exclude<Origin, 'signed' | 'typed'>, (pieces?: string, apps?: string) => string>,
    was: (before: string) => `Now it’s ${before}`,
    onlyTheirs: (app: string) => `A code only ${app} knows`,
    rest: 'Everything else it sends',
    empty: 'Nothing',
    yes: 'Yes',
    no: 'No',
    wrong: (app: string) => `${app} doesn’t take that here, so it’s back as it was.`,
    notChanged: 'That change didn’t reach us, so it’s back as it was. Try again.',
    went: {
      ended: (app) => `${app} isn’t connected any more. Nothing happened.`,
      notAllowed: (app) => `${app} doesn’t let your account do this. Nothing happened.`,
      busy: (app) => `${app} is too busy just now. Nothing happened. Try again in a minute.`,
      failed: (app) => `${app} said no. Nothing happened.`,
      unsure: (app) => `${app} didn’t answer, so it may have happened. Look there first.`,
      late: () => 'This has been here a while. Look it over, then press again.',
      going: () => 'It’s already on its way.',
    } satisfies Record<Exclude<Went, 'done'>, (app: string) => string>,
    offline: 'You’re offline, or we are. Look in the app before you press again.',
  },
  /** While it works out a sentence, and when it has to stop. */
  send: { it: 'Send it', with: (app: string) => `Send with ${app}`, next: 'It can be sent from here next time.', connect: 'Connect an app' },
  turn: {
    finding: 'Finding out how',
    looking: (app: string) => `Looking in ${app}`,
    remembering: 'Looking through what you kept',
    lookedIn: 'Looked in',
    needs: (app: string) => `This needs ${app}.`,
    after: 'Then this goes on by itself.',
    unfinished: 'We couldn’t finish this one. Nothing was sent or changed.',
    again: 'Try again',
  },
  apps: {
    title: 'My apps',
    body: 'Connect an app, then sign what you want done in it.',
    find: 'Find an app',
    findEmpty: 'Mail, calendar, notes…',
    /** Before anything is typed. */
    known: 'Many people use these',
    on: 'Connected',
    connect: 'Connect',
    connectTo: (app: string) => `Connect ${app}`,
    connecting: 'Finish in the other window',
    again: 'Open it again',
    needsKey: 'Needs a key',
    off: 'Disconnect',
    offFrom: (app: string) => `Disconnect ${app}`,
    isOff: (app: string) => `${app} is disconnected.`,
    notOff: (app: string) => `${app} didn’t let go. We’ll keep trying.`,
    none: (words: string) => `No app called “${words}”.`,
    more: (many: number) => `and ${many.toLocaleString('en')} more. Type to find yours.`,
    notNow: 'The list didn’t come. Try again.',
    notLinked: (app: string) => `${app} didn’t open its sign-in. Try again.`,
    cannot: 'Apps can’t be connected right now.',
    ended: { connected: 'It’s connected. You can close this window.', 'connect-refused': 'You didn’t allow it, so nothing is connected.', 'connect-lost': 'That didn’t work, so nothing is connected. Try again.' } satisfies Record<Ending, string>,
    /** Always there, because it's what they agree to. */
    promise: 'You sign in at the app itself, so we never see your password. Nothing is sent, added or changed there until you press.',
    leaves: { name: 'Who else sees something', body: 'Composio holds the permission, and keeps a record of what’s asked and done for up to a year. What’s needed for the thing you sign goes to OpenAI.' },
    /** In the browser, after signing in for the Mac app. */
    toMac: 'You’re signed in. Go back to the app on your Mac to finish.',
    toMacKey: 'Go back to the app',
    sign: 'Sign something',
  },
}
