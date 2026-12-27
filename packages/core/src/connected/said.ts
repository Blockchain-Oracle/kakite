// The everyday labels and titles of connected apps, as somebody would say them. Whatever isn't here keeps the app's own words.

export const LABELS = ['to', 'subject', 'message', 'text', 'title', 'name', 'description', 'starts', 'ends', 'due', 'place', 'people', 'notes', 'comment', 'priority', 'status', 'type', 'link', 'color', 'phone', 'email', 'channel', 'calendar', 'conversation', 'list', 'project', 'folder', 'file', 'labels', 'assignee', 'language', 'timezone', 'allDay', 'lasts', 'copy', 'hiddenCopy', 'event', 'task', 'page', 'document', 'team', 'group', 'address', 'caption', 'signature', 'isIn'] as const
export type LabelName = (typeof LABELS)[number]
export const DEEDS = ['send', 'reply', 'forward', 'create', 'add', 'change', 'upload', 'post', 'move', 'share'] as const
export type Deed = (typeof DEEDS)[number]
export const THINGS = ['email', 'message', 'event', 'task', 'comment', 'page', 'note', 'document', 'folder', 'file', 'post', 'issue', 'project', 'contact', 'list', 'card', 'channel', 'reminder', 'draft', 'ticket', 'playlist', 'meeting', 'video', 'image'] as const
export type Thing = (typeof THINGS)[number]
export type SaidWords = { labels: Record<LabelName, string>; deeds: Record<Deed, string>; /** With its "a", because some languages can't do without. */ things: Record<Thing, string> }

/** What apps call them, beside their own name. */
const LABEL_ALSO: Partial<Record<LabelName, readonly string[]>> = {
  to: ['recipient email', 'recipient', 'recipients', 'send to', 'to email'],
  message: ['body', 'message body', 'message text', 'email body'],
  text: ['content', 'markdown', 'text content'],
  title: ['summary', 'headline'],
  name: ['display name', 'new name', 'full name'],
  starts: ['start', 'start time', 'start date', 'start datetime', 'start date time', 'starts at', 'start · date time', 'start · datetime', 'start · date'],
  ends: ['end', 'end time', 'end date', 'end datetime', 'end date time', 'ends at', 'end · date time', 'end · datetime', 'end · date'],
  due: ['due date', 'due on', 'due at', 'due datetime', 'due string', 'deadline'],
  place: ['location', 'venue'],
  people: ['attendees', 'participants', 'invitees', 'members', 'guests'],
  notes: ['note'],
  link: ['url', 'website'],
  color: ['colour'],
  phone: ['phone number'],
  email: ['email address'],
  channel: ['channel id', 'channel name'],
  calendar: ['calendar id'],
  conversation: ['thread', 'thread id', 'chat', 'chat id'],
  list: ['task list', 'tasklist', 'list id', 'tasklist id'],
  project: ['project id'],
  folder: ['parent folder', 'folder id', 'parent folder id'],
  file: ['filename', 'file name', 'attachment', 'attachments'],
  labels: ['label', 'tags', 'tag'],
  timezone: ['time zone'],
  allDay: ['is all day', 'all day event'],
  lasts: ['duration', 'event duration', 'event duration minutes', 'duration minutes'],
  copy: ['cc', 'cc emails', 'cc recipients'],
  hiddenCopy: ['bcc', 'bcc emails', 'bcc recipients'],
  event: ['event id'],
  task: ['task id'],
  page: ['page id'],
  document: ['document id'],
  assignee: ['assignee id', 'assigned to'],
  signature: ['include signature'],
  isIn: ['parent', 'parent id', 'parent page'],
}
const DEED_ALSO: Partial<Record<Deed, readonly string[]>> = { reply: ['reply to'], add: ['quick add'], change: ['update', 'edit', 'reschedule'] }
const THING_ALSO: Partial<Record<Thing, readonly string[]>> = {
  email: ['email message', 'email thread', 'mail'],
  message: ['direct message', 'text message', 'chat message'],
  event: ['calendar event'],
  document: ['doc'],
  issue: ['work item'],
  list: ['task list'],
  draft: ['email draft'],
}

const byWord = <Name extends string>(names: readonly Name[], also: Partial<Record<Name, readonly string[]>>) => new Map(names.flatMap((name) => [name, ...(also[name] ?? [])].map((word) => [word, name] as const)))
const LABEL_OF = byWord(LABELS, LABEL_ALSO)
const DEED_OF = byWord(DEEDS, DEED_ALSO)
const THING_OF = byWord(THINGS, THING_ALSO)

/** `isTheirs`: it's still the app's own English. */
export type Said = { text: string; isTheirs: boolean }

export function labelIn(label: string, { labels }: SaidWords): Said {
  const name = LABEL_OF.get(label.toLowerCase())
  return name ? { text: labels[name], isTheirs: false } : { text: label, isTheirs: true }
}

const TITLE = /^(reply to|quick add|\S+)\s+(?:(?:an?|the|new)\s+)?(.+)$/
/** "Create Notion page" is "Create a page": which app it is stands right under it. */
export function titleIn(title: string, app: string, { deeds, things }: SaidWords): Said {
  const own = title.split(' ').filter((word) => !app.split(' ').includes(word))
  const [, first = '', rest = ''] = TITLE.exec(own.join(' ').toLowerCase()) ?? []
  const [deed, thing] = [DEED_OF.get(first), THING_OF.get(rest)]
  return deed && thing ? { text: `${deeds[deed]} ${things[thing]}`, isTheirs: false } : { text: title, isTheirs: true }
}
