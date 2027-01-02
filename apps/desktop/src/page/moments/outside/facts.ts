// Whoever is there in every moment, and what they have. A moment names only what's different.
import type { App } from '@kakite/core/apps/app'
import type { Card } from '@kakite/core/cards/card'
import type { Way } from '@kakite/core/cards/tone'
import type { MadeFile } from '@kakite/core/kept/file'
import type { Since } from '@kakite/core/kept/changed-since'
import type { Job } from '@kakite/core/kept/job'
import type { Person } from '@kakite/core/me'
import type { Body, Kind, Thing } from '@kakite/core/kept/thing'
import { USUAL_WAYS } from '@kakite/core/ways'
import type { Written } from '@kakite/core/asking/writing'
import type { Asked } from '../../../contract.ts'
import type { HandsAre } from './hands.ts'

/** `never`: nobody has said yes to it yet. */
export type CameraIs = 'there' | 'never' | 'dark' | 'covered' | 'taken' | 'refused' | 'none'
export type Facts = {
  /** The prototype's own evening. */
  at: Date
  person: Person | null
  things: Thing[]
  cards: Card[]
  jobs: Job[]
  apps: App[]
  files: MadeFile[]
  offline: boolean
  /** Otherwise it's good, whatever the real one is like just now. */ isSlow?: boolean
  /** They've been through the first minute, and said yes to the camera there. */
  isNew: boolean
  camera: CameraIs
  /** They said no to the microphone, or this browser has no hearing at all. */
  hearing?: 'refused' | 'never'
  hands: HandsAre
  /** What the reader sees in their hands. */
  reads: string
  /** And what the same film says when it's read a second time. */
  readsAgain?: string
  /** That second reading takes its time. As long as it does, nobody knows what it will say. */
  stillReads?: boolean
  /** What's made of their words, where it isn't just those words. */
  writes?: Partial<Written>
  /** They asked for something, and this is what it came to. Its card is in `cards`. */
  does?: Partial<Job>
  /** And this is what the next thing they ask for comes to. */
  thenDoes?: Partial<Job>
  /** What their words on a card become when they want them warmer or shorter. Without one it can't be said differently. */
  tones?: Record<string, Partial<Record<Way, string>>>
  /** They take it back, and it was changed in its app since. */
  since?: Since
  /** How it ends after their yes, when it doesn't just go. */
  goes?: Partial<Card>
  /** What became of it in that app's own drafts, by the time they come back to the card. */
  inDrafts?: Partial<Card>
  /** What the main program answers, where that's something else than usual. */
  mac: Partial<Asked>
  /** The same for our server: "POST /api/apps/calendar". A function is asked each time, and can take its time. */
  server: Record<string, unknown>
}

export const NOW = new Date('2026-12-30T17:48:00')
const MINUTE = 60_000
/** So many minutes before that evening. */
export const ago = (minutes: number) => new Date(NOW.getTime() - minutes * MINUTE).toISOString()
let last = 0
const id = () => `00000000-0000-4000-8000-${String(++last).padStart(12, '0')}`

export const app = (name: string, key: string, more: Partial<App> = {}): App => ({
  id: id(),
  n: ++last,
  app: key,
  name,
  who: 'adaeze@example.com',
  stands: 'works',
  may: {},
  uses: [],
  stoodAt: ago(60 * 24),
  ...more,
})
export const thing = <K extends Kind>(kind: K, words: string, body: Body<K>, minutes = 60): Thing => ({
  id: id(),
  mark: id(),
  n: ++last,
  kind,
  words,
  body,
  madeAt: ago(minutes),
  changedAt: ago(minutes),
  gone: false,
})
export const card = (words: string, more: Partial<Card> = {}): Card => ({
  id: id(),
  n: ++last,
  attempt: 0,
  does: 'Send',
  app: 'Gmail',
  logo: 'gmail',
  to: [{ name: 'Mom', address: 'mom@example.com' }],
  words,
  print: `print-${last}`,
  stands: 'waiting',
  madeAt: ago(1),
  changedAt: ago(1),
  stoodAt: ago(1),
  ...more,
})
export const job = (asked: string, more: Partial<Job> = {}): Job => ({
  id: id(),
  n: ++last,
  asked,
  stands: 'done',
  steps: [],
  madeAt: ago(2),
  stoodAt: ago(1),
  ...more,
})

const at = NOW.getTime() - 5 * 60 * MINUTE
export const USUAL: Facts = {
  at: NOW,
  person: {
    id: 'adaeze',
    guest: false,
    name: 'Adaeze Obi',
    email: 'adaeze@example.com',
    worked: 3,
    ways: USUAL_WAYS,
  },
  things: [
    thing('note', 'Milk, eggs, rice and the small lemons.', {}, 200),
    thing(
      'talk',
      'Talk with Sam',
      {
        where: 'here',
        ended: ago(240),
        people: [{ id: 1, name: 'Sam' }],
        lines: [
          { id: 'l1', who: 1, words: 'Shall we meet on Tuesday at nine?', at },
          { id: 'l2', who: 0, words: 'Nine is good. I’ll bring the drawings.', at: at + 6000 },
        ],
      } as Body<'talk'>,
      240,
    ),
    thing('person', 'Dad', { from: { at: ago(4000), by: 'signed' } }, 4000),
    thing('fact', 'You can’t eat nuts.', { from: { at: ago(4000), by: 'signed' } }, 4000),
  ],
  cards: [],
  jobs: [],
  apps: [
    app('Gmail', 'gmail'),
    app('Google Calendar', 'googlecalendar'),
    app('Slack', 'slack'),
    app('Notion', 'notion'),
    app('Todoist', 'todoist'),
  ],
  files: [],
  offline: false,
  isNew: false,
  camera: 'there',
  hands: 'down',
  reads: '',
  mac: {},
  server: {},
}
