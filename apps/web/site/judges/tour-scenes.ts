import type { Said } from '@app/core/calls/said'
import type { Act } from '@app/core/connected/act'
import { LETTERS } from '@app/core/constants/reading'
import type { SampleId } from '@app/core/constants/samples'
import type { AppShown } from '@app/core/mind/contract'
import { linesOf } from '@app/core/reading/sentences'
import { markFacts } from '@app/core/signing/marks'
import { AT_REST, type SentenceView, type StageView } from '@app/ui/signing/view'
import type { FilmName } from '../landing/films'

/** What stands on the stage from one moment to the next. */
export type Scene =
  | { on: 'sheet'; view?: StageView; read?: SentenceView; hands?: FilmName; /** The whole of Sam's message, or one line of it. */ message?: 'whole' | 'line' }
  | { on: 'letter'; at: number }
  | { on: 'video' }
  | { on: 'call'; view?: StageView; said: readonly Said[]; /** Whose voice is heard this moment. */ voice?: 'theirs' | 'yours' }
  | { on: 'mac'; view?: StageView; read?: SentenceView; /** The words are in the app they were writing in. */ isPut?: boolean }

export type Chapter = {
  id: string
  name: string
  says: string
  /** The step in the list below that does the same for real. */
  step: string
  seconds: number
  scenes: readonly { from: number; scene: Scene }[]
  /** What to show where nothing moves. */
  still: Scene
}

export const GMAIL: AppShown = { slug: 'gmail', name: 'Gmail' }

const written = (text: string, more: Partial<SentenceView> = {}): SentenceView => ({
  by: 'camera',
  text,
  pieces: markFacts(text),
  out: text,
  shown: 'tidy',
  ways: [],
  segments: [],
  isEdited: false,
  checking: 'agrees',
  borrowed: [],
  recalled: [],
  ...more,
})
const signing = (sample: SampleId): StageView => ({ ...AT_REST, phase: 'signing', by: 'sample', sample, handsSeen: true })
const reading = (sample: SampleId): StageView => ({ ...AT_REST, phase: 'reading', by: 'sample', sample })

const ANSWER = 'I can’t come tomorrow. Can we meet on Thursday?'
const TELL_MOM = 'Tell my mom I’ll be home for dinner.'

const field = (name: string, label: string, text: string, more: Partial<Act['fields'][number]> = {}): Act['fields'][number] => ({ path: [name], label, role: 'plain', text, origin: 'signed', pieces: [], isUsual: false, box: 'words', ...more })
const TO_MOM: Act = {
  kind: 'act',
  id: 'tour',
  app: { ...GMAIL, site: 'https://mail.google.com' },
  title: 'Send email',
  press: 'send',
  fields: [field('recipient_email', 'Recipient email', 'mom@example.com', { role: 'goes', origin: 'app', apps: [GMAIL.name] }), field('subject', 'Subject', 'Home for dinner'), field('body', 'Body', 'I’ll be home for dinner.', { role: 'long' })],
  seal: 'tour',
}
const mailToMom = (isDone: boolean): Scene => ({ on: 'sheet', read: written(TELL_MOM, { task: { plan: TO_MOM, isUsed: isDone, isDone } }) })
const onCamera = (phase: 'signing' | 'reading'): StageView => ({ ...AT_REST, phase, shot: { clip: '/samples/late.mp4', mirrored: false }, handsSeen: phase === 'signing' })
const LATE = 'I’m running late. Please start without me.'

const them = (id: string, at: number, text: string): Said => ({ id, by: 'them', at, to: at + 2_000, text })
const TRIP = [them('a', 0, 'The flight is on Thursday, January 14, at 7:40 in the morning.'), them('b', 4_000, 'The hotel is 180 dollars a night, and the first two nights are paid.'), them('c', 9_000, 'So, can you come with us?')] as const
const YES: Said = { id: 'y', by: 'you', at: 14_000, text: 'Yes, I will be there.', how: 'said' }

export const LETTER_LINES = linesOf(LETTERS.en)

/** The example video's own lines, as they were read. */
export const VIDEO_LINES = [
  { from: 1, to: 3.6, text: 'I’m running late, so please start without me.' },
  { from: 5.5, to: 6.9, text: 'I can’t come tomorrow.' },
  { from: 7.1, to: 9, text: 'Can we meet on Thursday?' },
  { from: 10.4, to: 13, text: 'Tell my mom I’ll be home for dinner.' },
  { from: 14.4, to: 15.9, text: 'Yes, I’ll be there.' },
] as const

/** About a minute in all. The times follow the films: she's never cut off, and nobody waits long after her. */
export const CHAPTERS: readonly Chapter[] = [
  {
    id: 'answer',
    name: 'Sign',
    says: 'Answer by signing. It’s read twice, and the words to check stay marked.',
    step: 'you',
    seconds: 11.5,
    scenes: [
      { from: 0, scene: { on: 'sheet', message: 'whole' } },
      { from: 2, scene: { on: 'sheet', message: 'line', view: signing('thursday'), hands: 'thursday' } },
      { from: 5.9, scene: { on: 'sheet', message: 'line', view: reading('thursday') } },
      { from: 6.7, scene: { on: 'sheet', message: 'line', read: written(ANSWER, { checking: 'waiting' }) } },
      { from: 8, scene: { on: 'sheet', message: 'line', read: written(ANSWER) } },
    ],
    still: { on: 'sheet', message: 'line', read: written(ANSWER) },
  },
  {
    id: 'do',
    name: 'Get it done',
    says: 'Ask for it, and it’s ready in your app. Nothing is sent until you press.',
    step: 'task',
    seconds: 11,
    scenes: [
      { from: 0, scene: { on: 'sheet', view: signing('mom') } },
      { from: 2.9, scene: { on: 'sheet', view: reading('mom') } },
      { from: 3.6, scene: { on: 'sheet', read: written(TELL_MOM, { doing: { doing: 'looking', app: GMAIL }, task: { isUsed: false, isDone: false } }) } },
      { from: 5, scene: mailToMom(false) },
      { from: 9, scene: mailToMom(true) },
    ],
    still: mailToMom(false),
  },
  {
    id: 'read',
    name: 'Read to me',
    says: 'A letter is signed to you, one sentence at a time, with the English beside it.',
    step: 'letter',
    seconds: 10.4,
    scenes: [
      { from: 0, scene: { on: 'letter', at: 0 } },
      { from: 4.5, scene: { on: 'letter', at: 1 } },
      { from: 7, scene: { on: 'letter', at: 2 } },
    ],
    still: { on: 'letter', at: 2 },
  },
  {
    id: 'videos',
    name: 'Videos',
    says: 'Put English under a signed video. Correct the lines, and save it.',
    step: 'video',
    seconds: 9.4,
    scenes: [{ from: 0, scene: { on: 'video' } }],
    still: { on: 'video' },
  },
  {
    id: 'calls',
    name: 'Calls',
    says: 'Their words appear as they speak. Sign your answer, and it’s said aloud.',
    step: 'call',
    seconds: 10,
    scenes: [
      { from: 0, scene: { on: 'call', said: TRIP.slice(0, 1), voice: 'theirs' } },
      { from: 1.8, scene: { on: 'call', said: TRIP.slice(0, 2), voice: 'theirs' } },
      { from: 3.6, scene: { on: 'call', said: TRIP, voice: 'theirs' } },
      { from: 5, scene: { on: 'call', said: TRIP, view: signing('there') } },
      { from: 6.4, scene: { on: 'call', said: TRIP, view: reading('there') } },
      { from: 7.1, scene: { on: 'call', said: [...TRIP, YES], voice: 'yours' } },
      { from: 9, scene: { on: 'call', said: [...TRIP, YES] } },
    ],
    still: { on: 'call', said: [...TRIP, YES] },
  },
  {
    id: 'mac',
    name: 'On your Mac',
    says: 'One key opens it over any app. The words land where your cursor was.',
    step: 'mac',
    seconds: 11,
    scenes: [
      { from: 0, scene: { on: 'mac', view: onCamera('signing') } },
      { from: 3.4, scene: { on: 'mac', view: onCamera('reading') } },
      { from: 4.4, scene: { on: 'mac', read: written(LATE) } },
      { from: 8.4, scene: { on: 'mac', isPut: true } },
    ],
    still: { on: 'mac', read: written(LATE) },
  },
]
