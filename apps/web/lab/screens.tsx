'use client'

import { useSearchParams } from 'next/navigation'
import { type ReactNode, useEffect, useState } from 'react'
import { isLanguage } from '@app/core/i18n'
import { signingWords } from '@app/core/i18n/signing'
import { FAILURES, type Failure } from '@app/core/signing/contract'
import { markFacts, markText } from '@app/core/signing/marks'
import { createSights } from '@app/core/signing/sights'
import type { Trouble } from '@app/core/signing/turn'
import type { Front, Look } from '@app/core/front/contract'
import type { AppShown } from '@app/core/mind/contract'
import { JobBar } from '@app/ui/frame/job-bar'
import { type Act, isBusy, SignExtras, SignKey } from '@app/ui/signing/controls'
import { DeskLayout } from '@app/ui/signing/desk-layout'
import { canTryAgain, Facts, TroubleNote } from '@app/ui/signing/notices'
import { type Did, Paper } from '@app/ui/signing/paper'
import { AT_REST, type SentenceView, type Shot, type StageView } from '@app/ui/signing/view'
import { You } from '@app/ui/signing/you'
import { JOBS, pathTo } from '@app/core/constants/jobs'
import { frameWords } from '@app/core/i18n/frame'
import { FrameProvider } from '@app/ui/frame/frame'
import Link from 'next/link'
import { FIRST_SAMPLES, LETTER_SAMPLES, MESSAGE_SAMPLES } from '@app/core/constants/samples'
import { AddFront } from '@app/ui/front/add-front'
import { FrontStrip, Replies } from '@app/ui/front/front-strip'
import { Known } from '@app/ui/front/known'
import { connectedWords } from '@app/core/i18n/connected'
import { frontWords } from '@app/core/i18n/front'
import type { BoxAnswer } from '@app/core/doing/contract'
import type { Line } from '@app/core/memory/contract'
import { RewriteSheet } from '@app/ui/rewriting/rewrite-sheet'
import { HowItSounds } from '@app/ui/signing/sentence-notes'
import { AppFrame } from '@/site/app-frame'
import type { Act as AppAct } from '@app/core/connected/act'
import { AppsScreen } from '@app/ui/connected/apps-screen'
import { ASKED_STATES, AskedShot } from './asked-screens'
import acts from './acts.json'
import { REWRITES } from './rewrites'
import { type FrontId, FRONTS } from './fronts'
import { CALL_STATES, CallShot } from './call-screens'
import { READ_STATES, ReadShot } from './read-screens'
import { MINE_STATES, MineShot } from './mine-screens'
import { review } from './review'
import { VIDEO_STATES, VideoShot } from './video-screens'

const nothing = () => {}
export const shot: Shot = { clip: '/samples/thursday.mp4', mirrored: false }
export const live = (view: Partial<StageView>): StageView => ({ ...AT_REST, shot, ...view })
const text = 'I can’t come tomorrow. Can we meet on Thursday?'
export const read = (view: Partial<SentenceView>): SentenceView => ({
  by: 'camera',
  text,
  pieces: markFacts(view.text ?? text),
  out: view.text ?? text,
  shown: 'tidy',
  ways: [],
  segments: [{ id: 'one', start: 0, end: 3, text: view.text ?? text }],
  isEdited: false,
  checking: 'agrees',
  borrowed: [],
  recalled: [],
  ...view,
})
const FORM_SIGNED = 'I can start January 4. I want to join because I like working with my hands. A friend told me about it.'
const inBox = (id: string, label: string, answer: string, more: Partial<BoxAnswer> = {}): BoxAnswer => ({ id, label, text: answer, old: '', isPick: false, ...more })
const FORM = [
  inBox('b1', 'Full name', 'Ada Bello', { old: 'A' }),
  inBox('b2', 'Address', '14 Palm Street, Leeds', { recalled: 'address' }),
  inBox('b3', 'Start date (DD/MM/YYYY)', '04/01/2027'),
  inBox('b4', 'Why would you like to join the evening class?', 'I like working with my hands.'),
  inBox('b5', 'How did you hear about us?', 'A friend', { isPick: true }),
]

const line = (id: string, kind: Line['kind'], words: string, more: Partial<Line> = {}): Line => ({ id, kind, text: words, who: [], said: 'you', at: Date.UTC(2026, 11, 22, 9), from: id, ...more })
const ADDRESS = line('address', 'fact', 'Your address is 14 Palm Street.')
const TOLD_BY_APPS: Line[] = [
  { id: 'mail:12', kind: 'moment', text: 'Sam wrote about “Thursday”: Could we do Friday at 3 instead?', who: ['Sam'], said: 'them', at: Date.now() - 3_600_000, from: 'mail:', in: 'mail' },
  { id: 'calendar:d:2027-01-01', kind: 'date', text: 'Dentist, Main Street 4, until 15:45', who: [], said: 'you', at: Date.now(), from: 'calendar:', in: 'calendar', day: '2027-01-01', time: '15:00' },
]
const ROOM = line('room', 'moment', 'Sam said the big room is free on Friday.', { said: 'them', who: ['Sam'] })
const DENTIST = line('dentist', 'date', 'The dentist, on Allen Avenue.', { day: '2027-01-01', time: '15:00' })
const FILE = line('file', 'promise', 'Send Sam the file.', { by: 'you', who: ['Sam'] })
const WAYS = [{ id: 'boss', name: 'Email to my boss', how: 'Start with Hi Dana.' }]
const remind = { text: 'Remind me to call the bank on Friday at three.' }
const failed = (trouble: Trouble): State => ({ view: trouble.startsWith('camera') || trouble === 'other-tab' || trouble === 'cannot-film' ? { ...AT_REST, phase: 'failed', trouble } : live({ phase: 'failed', trouble, canRetry: true }) })

type State = { view?: StageView; sentence?: SentenceView; page?: string; later?: string; facts?: 'first' | 'again'; notes?: 'left' | 'cancelled'; about?: FrontId; known?: Line[]; sender?: AppShown | 'many'; adding?: { isOpening: boolean; photo: string; trouble?: Failure }; did?: Did; rewrite?: keyof typeof REWRITES }

const TROUBLES = ['camera-refused', 'camera-none', 'camera-busy', 'camera-lost', 'cannot-film', 'other-tab', 'nothing-seen', ...FAILURES] as const

/** Every state of the signing page, by name, so each can be looked at without making it happen. */
/** Laid out by the server's own code from what these four apps really take. */
const CALENDAR = { slug: 'googlecalendar', name: 'Google Calendar' }
const ACTS = acts as Record<'mail' | 'move' | 'slack' | 'note', unknown> as Record<'mail' | 'move' | 'slack' | 'note', AppAct>

export const STATES: Record<string, State> = {
  rest: {},
  typed: { page: 'Hi Sam,' },
  facts: { facts: 'first' },
  'facts-again': { facts: 'again' },
  asking: { view: { ...AT_REST, phase: 'asking' } },
  opening: { view: live({ phase: 'opening' }) },
  now: { view: live({ phase: 'signing' }) },
  seen: { view: live({ phase: 'signing', handsSeen: true }) },
  hands: { view: live({ phase: 'signing', help: 'no-hands' }) },
  dark: { view: live({ phase: 'signing', help: 'dark' }) },
  more: { view: live({ phase: 'signing', handsSeen: true }), page: 'Hi Sam, thanks for the notes.' },
  sample: { view: { ...AT_REST, phase: 'signing', by: 'sample', sample: 'thursday', handsSeen: true } },
  reading: { view: live({ phase: 'reading' }) },
  recording: { view: live({ phase: 'recording', why: 'busy' }) },
  file: { view: live({ phase: 'recording', by: 'file' }) },
  cancelled: { view: live({ phase: 'cancelled', canRetry: true }), notes: 'cancelled' },
  ...Object.fromEntries(TROUBLES.map((trouble) => [trouble, failed(trouble)])),
  tidying: { sentence: read({ tidying: 'waiting', checking: 'waiting', text: 'I can’t come tomorrow can we meet Thursday' }) },
  agrees: { sentence: read({}), page: 'Hi Sam,' },
  example: { sentence: read({ by: 'sample', sample: 'thursday', asked: text }) },
  differs: {
    sentence: read({
      checking: 'differs',
      readings: { first: markText('I can come tomorrow. Can we meet on Tuesday?', ['can', 'Tuesday']), second: markText(text, ['can’t', 'Thursday']), secondText: text },
    }),
  },
  polishing: { sentence: read({ shown: 'polished', tidying: 'polishing' }) },
  unchecked: { sentence: read({ tidying: 'failed', checking: 'failed' }) },
  edited: { sentence: read({ isEdited: true }) },
  later: { page: 'Hi Sam, I can come tomorrow.', later: 'I can’t come tomorrow.' },
  left: { notes: 'left' },
  ways: { sentence: read({ ways: WAYS, shown: 'boss', text: 'Hi Dana,\n\nI can’t come tomorrow. Can we meet on Thursday?\n\nThanks' }) },
  translated: { sentence: read({ written: { to: 'fr', step: 'done', text: 'Je ne peux pas venir demain. Pouvons-nous nous voir jeudi ?', lost: [] } }) },
  'translated-right': { sentence: read({ written: { to: 'ar', step: 'done', text: 'لا أستطيع الحضور غدًا. هل يمكننا أن نلتقي يوم الخميس؟', lost: [] } }) },
  'translated-lost': { sentence: read({ written: { to: 'es', step: 'done', text: 'No puedo ir mañana. ¿Nos vemos el martes?', lost: ['Thursday'] } }) },
  translating: { sentence: read({ written: { to: 'ja', step: 'waiting', lost: [] } }) },
  'not-translated': { sentence: read({ written: { to: 'pt', step: 'failed', lost: [] } }) },
  shortcut: { sentence: read({ text: '12 Allen Avenue\nIkeja, Lagos', isEdited: true, shortcut: { sign: 'my address', isOpen: true } }) },
  'shortcut-in': { sentence: read({ text: 'Send it to my address on Thursday.', shortcut: { sign: 'my address', isOpen: false } }) },
  teach: { sentence: read({ text: 'Ask Okafor to call me on Thursday.', isEdited: true, correction: { was: 'Ocafor', now: 'Okafor' } }) },
  deleted: { page: 'Hi Sam, thanks for the notes.', did: { says: 'Deleted the last sentence.', undo: nothing, write: { text: 'Delete that.', now: nothing } } },
  rewrite: { rewrite: 'first' },
  'rewrite-working': { rewrite: 'working' },
  'rewrite-shorter': { rewrite: 'shorter' },
  'rewrite-signing': { rewrite: 'first', view: live({ phase: 'signing', handsSeen: true }) },
  'rewrite-signed': { rewrite: 'signed' },
  'rewrite-lost': { rewrite: 'lost' },
  'rewrite-new': { rewrite: 'allNew' },
  'rewrite-same': { rewrite: 'same' },
  'rewrite-offline': { rewrite: 'offline' },
  'rewrite-unread': { rewrite: 'first', view: live({ phase: 'failed', trouble: 'nothing-seen' }) },
  rewritten: { page: 'I can’t come tomorrow. Can we meet on Thursday?', did: { says: 'Rewritten.', undo: nothing } },
  planning: { sentence: read({ ...remind, task: { isUsed: false, isDone: false }, checking: 'waiting' }) },
  reminder: { sentence: read({ ...remind, task: { plan: { kind: 'reminder', what: 'to call the bank', day: '2027-01-01', time: '15:00', every: null }, isUsed: false, isDone: false } }) },
  // What the judges' list plays, for its pictures.
  'reminder-doctor': { sentence: read({ text: 'Remind me to call the doctor tomorrow.', task: { plan: { kind: 'reminder', what: 'to call the doctor', day: '2026-12-28', time: null, every: null }, isUsed: false, isDone: false } }) },
  'reminder-about': { about: 'message', sentence: read({ text: 'Remind me about this.', task: { plan: { kind: 'reminder', what: 'about meeting Sam', day: '2026-12-28', time: '15:00', every: null }, isUsed: false, isDone: false } }) },
  'reminder-gaps': { sentence: read({ ...remind, task: { plan: { kind: 'reminder', what: 'to pay rent', day: null, time: null, every: null }, isUsed: false, isDone: false } }) },
  every: { sentence: read({ ...remind, task: { plan: { kind: 'event', what: 'Swimming with Ada', day: '2026-12-31', time: null, every: 'week', minutes: null, place: 'Teslim Balogun Stadium' }, isUsed: true, isDone: false }, readings: undefined }) },
  'task-differs': {
    sentence: read({
      ...remind,
      checking: 'differs',
      task: { plan: { kind: 'reminder', what: 'to call the bank', day: '2027-01-01', time: '15:00', every: null }, isUsed: true, isDone: false },
      readings: { first: markText(remind.text, ['Friday']), second: markText('Remind me to call the bank on Thursday at three.', ['Thursday']), secondText: 'Remind me to call the bank on Thursday at three.' },
    }),
  },
  tell: { sentence: read({ text: 'Tell my boss I’m sick today.', task: { plan: { kind: 'message', to: 'your boss', subject: 'Sick today', text: 'I’m sick today.' }, isUsed: false, isDone: false } }) },
  answer: { sentence: read({ text: 'When is the next eclipse?', task: { plan: { kind: 'find', question: 'When is the next total solar eclipse?' }, answer: { text: 'It’s on 2 August 2027. You can see all of it from southern Spain, North Africa and Arabia.', sources: [{ title: 'Future eclipses', url: 'https://science.nasa.gov/eclipses' }] }, isUsed: false, isDone: false } }) },
  finding: { sentence: read({ text: 'When is the next eclipse?', task: { plan: { kind: 'find', question: 'When is the next total solar eclipse?' }, answering: 'waiting', isUsed: false, isDone: false } }) },
  open: { sentence: read({ text: 'Open YouTube.', task: { plan: { kind: 'open', name: 'YouTube', address: 'https://www.youtube.com' }, isUsed: false, isDone: false } }) },
  about: { about: 'letter' },
  message: { about: 'message' },
  first: { about: 'ours' },
  'message-looking': { about: 'looking' },
  'message-unseen': { about: 'unseen' },
  'message-now': { about: 'message', view: live({ phase: 'signing', handsSeen: true }) },
  'message-answered': { about: 'message', sentence: read({ text: 'I can’t come tomorrow at 3. Could we meet on Thursday?' }) },
  'send-one': { about: 'message', sentence: read({ text: 'I can’t come tomorrow at 3. Could we meet on Thursday?' }), sender: { slug: 'gmail', name: 'Gmail' } },
  'send-many': { about: 'message', sentence: read({ text: 'I can’t come tomorrow at 3. Could we meet on Thursday?' }), sender: 'many' },
  'send-typed': { about: 'message', page: 'Yes, tomorrow at 3 works.', sender: { slug: 'gmail', name: 'Gmail' } },
  sending: { about: 'message', sentence: read({ text: 'I can’t come tomorrow. Can we meet on Thursday?', doing: { doing: 'looking', app: { slug: 'gmail', name: 'Gmail' } }, task: { isSending: true, isUsed: false, isDone: false } }) },
  'message-borrowed': { about: 'message', sentence: read({ text: 'Yes, I can come tomorrow at 3.', borrowed: ['tomorrow', '3'] }) },
  'message-used': { about: 'message', page: 'Yes, tomorrow at 3 works.' },
  'message-asks': { about: 'message', sentence: read({ text: 'Tomorrow no good Thursday', asks: { question: 'Which day is no good?', choices: ['Tomorrow', 'Thursday'] } }) },
  adding: { adding: { isOpening: false, photo: '' } },
  'adding-opening': { adding: { isOpening: true, photo: '/signers/you.webp' } },
  'adding-failed': { adding: { isOpening: false, photo: '', trouble: 'bad-video' } },
  several: {
    sentence: read({
      text: 'Tell my boss I’m sick, and remind me to call the doctor at three.',
      task: {
        plan: { kind: 'message', to: 'your boss', subject: 'Sick today', text: 'I’m sick.' },
        more: [{ kind: 'reminder', what: 'to call the doctor', day: '2027-01-01', time: '15:00', every: null }],
        isUsed: false,
        isDone: false,
      },
    }),
  },
  form: { sentence: read({ text: FORM_SIGNED, task: { plan: { kind: 'fill', boxes: FORM, empty: ['Phone', 'Emergency contact'], unplaced: [] }, toldBy: [ADDRESS], isUsed: false, isDone: false } }) },
  'form-gaps': { sentence: read({ text: FORM_SIGNED, task: { plan: { kind: 'fill', boxes: FORM.slice(1, 3).map((box) => ({ ...box, old: box.id === 'b2' ? '9 Mill Lane' : '', recalled: undefined })), empty: ['Full name'], unplaced: ['Friday', 'not'] }, isUsed: false, isDone: false } }) },
  'turn-finding': { sentence: read({ text: 'Move my 3 o’clock with Dana to 4.', tidying: 'waiting', checking: 'waiting', doing: { doing: 'finding' } }) },
  'turn-looking': { sentence: read({ text: 'Move my 3 o’clock with Dana to 4.', tidying: 'waiting', doing: { doing: 'looking', app: CALENDAR } }) },
  'turn-remembering': { sentence: read({ text: 'When is my dentist?', tidying: 'waiting', doing: { doing: 'remembering' } }) },
  'turn-do': { sentence: read({ text: 'Move my 3 o’clock with Dana to 4.', tidying: 'waiting', doing: { doing: 'looking', app: CALENDAR }, task: { isUsed: false, isDone: false } }) },
  'turn-connect': { sentence: read({ text: 'Tell the team on Slack that I’m late.', connects: { slug: 'slack', name: 'Slack' } }) },
  'turn-asks': { sentence: read({ text: 'Tell Dana I’m late.', asks: { question: 'Which Dana?', choices: ['Dana Lee, dana.lee@example.com', 'Dana Ortiz, d.ortiz@example.com'], looked: [{ slug: 'gmail', name: 'Gmail' }] } }) },
  'turn-unfinished': { sentence: read({ text: 'Move my 3 o’clock with Dana to 4.', notDone: 'unfinished' }) },
  'turn-told': { sentence: read({ text: 'When is my dentist?', task: { plan: { kind: 'find', question: 'When is my dentist?' }, answer: { text: 'On Tuesday, December 29, at 4 PM, at Main Street 4.', sources: [] }, looked: [CALENDAR, { slug: 'gmail', name: 'Gmail' }], isUsed: false, isDone: false } }) },
  'act-mail': { sentence: read({ text: 'Tell Dana I’m late. I’ll be there at 4 on Monday.', task: { plan: ACTS.mail, isUsed: false, isDone: false } }) },
  'act-move': { sentence: read({ text: 'Move my 3 o’clock with Dana tomorrow to 4.', task: { plan: ACTS.move, isUsed: false, isDone: false } }) },
  'act-slack': { sentence: read({ text: 'Tell general the kitchen is closed. Lunch is in the garden.', task: { plan: ACTS.slack, isUsed: false, isDone: false } }) },
  'act-note': { sentence: read({ text: 'New page: trip to Abuja, bus at 7. Pack passport and charger.', task: { plan: ACTS.note, isUsed: false, isDone: false } }) },
  'act-two': { sentence: read({ text: 'Move my 3 o’clock with Dana to 4, and tell Dana.', task: { plan: ACTS.move, more: [ACTS.mail], isUsed: false, isDone: false } }) },
  run: { sentence: read({ text: 'Turn the lights off.', task: { plan: { kind: 'run', name: 'Lights off', input: null }, isUsed: false, isDone: false } }) },
  'run-with': { sentence: read({ text: 'Put milk and eggs on my list.', task: { plan: { kind: 'run', name: 'Add to list', input: 'milk and eggs' }, isUsed: false, isDone: false } }) },
  'from-memory': { sentence: read({ text: 'My address is 14 Palm Street.', recalled: [ADDRESS] }) },
  'from-theirs': { about: 'message', sentence: read({ text: 'Is the big room still free on Friday?', recalled: [ROOM] }) },
  told: { sentence: read({ text: 'What did Sam say about the room?', task: { plan: { kind: 'find', question: 'What did Sam say about the room?' }, answer: { text: 'Sam said the big room is free on Friday.', sources: [] }, toldBy: [ROOM], isUsed: false, isDone: false } }) },
  'calendar-off': { sentence: read({ text: 'Am I free on Friday at three?', task: { plan: { kind: 'find', question: 'Are you free on Friday at three?' }, answer: { text: '', sources: [] }, isUnknown: true, missing: { app: 'calendar', why: 'off' }, isUsed: false, isDone: false } }) },
  'mail-failed': { sentence: read({ text: 'Did anyone write to me?', task: { plan: { kind: 'find', question: 'Did anyone write to you?' }, answer: { text: '', sources: [] }, isUnknown: true, missing: { app: 'mail', why: 'failed' }, isUsed: false, isDone: false } }) },
  'told-apps': { sentence: read({ text: 'Who is waiting for me?', task: { plan: { kind: 'find', question: 'Who is waiting for you?' }, answer: { text: 'Sam is. Sam wants to move Thursday to Friday at 3, and you have the dentist then.', sources: [] }, toldBy: TOLD_BY_APPS, isUsed: false, isDone: false } }) },
  unknown: { sentence: read({ text: 'What was the name of my old dentist?', task: { plan: { kind: 'find', question: 'What was the name of your old dentist?' }, answer: { text: '', sources: [] }, isUnknown: true, isUsed: false, isDone: false } }) },
  remember: { sentence: read({ text: 'Remember Dana doesn’t eat meat.', task: { plan: { kind: 'remember', text: 'Dana doesn’t eat meat.', who: ['Dana'], by: null, day: null, time: null }, isUsed: false, isDone: false } }) },
  'remember-day': { sentence: read({ text: 'Remember I promised Ada the file by Friday.', task: { plan: { kind: 'remember', text: 'Send Ada the file.', who: ['Ada'], by: 'you', day: '2027-01-01', time: null }, isUsed: false, isDone: false } }) },
  'about-known': { about: 'message', known: [DENTIST, FILE] },
  'about-answer': { about: 'letter', sentence: read({ text: 'What time does the water come back on?', task: { plan: { kind: 'find', question: 'What time does the water come back on?' }, answer: { text: 'The water comes back on at 1 on Tuesday, January 12.', sources: [] }, isAboutFront: true, isUsed: false, isDone: false } }) },
  cannot: { sentence: read({ text: 'Pay my electricity bill.', notDone: 'cannot' }) },
}

export function Screens() {
  const params = useSearchParams()
  const state = params.get('state') ?? 'rest'
  const { view = AT_REST, sentence, page = '', later, facts, notes, about, known, adding, did, rewrite, sender } = STATES[state] ?? {}
  const asked = params.get('language') ?? ''
  const language = isLanguage(asked) ? asked : 'en'
  const words = signingWords(language)
  const { send } = connectedWords(language)
  const [sights] = useState(createSights)
  // Two hands that move about as signing hands do, so the line can be looked at without a camera.
  useEffect(() => {
    const at = (x: number, y: number) => Array.from({ length: 21 }, () => ({ x, y }))
    const timer = setInterval(() => {
      const now = performance.now()
      if (view.handsSeen) sights.tell({ hands: [at(0.4, 0.55 + Math.sin(now / 260) * 0.2), at(0.68, 0.7 - Math.sin(now / 410) * 0.25)], dark: false })
    }, 100)
    return () => clearInterval(timer)
  }, [sights, view.handsSeen])

  const { trouble } = view
  const shown: { front: Front; look?: Look; isLooking: boolean } | undefined = about && FRONTS[about]
  const isAsking = facts !== undefined || adding !== undefined || (rewrite !== undefined && !isBusy(view))
  const sentenceNow = sentence && { id: 'one', view: sentence, shot: sentence.by === 'sample' ? undefined : shot }
  const says: Record<string, ReactNode> = { left: words.leftToday(40), cancelled: words.cancelled }
  const frame = frameWords(language)
  const act: Act = { near: nothing, sign: nothing, signHere: nothing, signAgain: nothing, another: nothing, stop: nothing, cancel: nothing, undo: nothing, retry: nothing, doIt: nothing }
  return (
    <AppFrame language={language}>
      <FrameProvider places={JOBS.map((id) => ({ id, name: frame.jobs[id], short: frame.short[id], href: pathTo(language, id) }))} LinkTo={Link}>
      {state === 'apps' ? <AppsScreen language={language} /> : state in ASKED_STATES ? <AskedShot state={state} language={language} /> : state in MINE_STATES ? <MineShot state={state} language={language} /> : state in CALL_STATES ? <CallShot state={state} language={language} /> : state in VIDEO_STATES ? <VideoShot state={state} language={language} /> : state in READ_STATES ? <ReadShot state={state} language={language} /> : !(state in STATES) ? <h1 className="py-40 text-center text-title font-semibold">No such state: {state}</h1> : <DeskLayout
        picture={<You view={view} read={sentenceNow} words={words} size={facts ? 'none' : (sentence ?? trouble) || isAsking ? 'small' : about && !isBusy(view) ? (page ? 'small' : 'aside') : 'full'} />}
        bar={
          !isAsking && (
            <JobBar at="sign" isBusy={isBusy(view)}>
              <SignKey view={view} read={sentence} words={words} act={act} isQuiet={canTryAgain(trouble, view.canRetry) || (page !== '' && !isBusy(view))} />
            </JobBar>
          )
        }
        extras={!isAsking && <SignExtras view={view} read={sentence} words={words} act={act} onFile={nothing} />}
        notes={notes && says[notes]}
        paper={
          <Paper
            view={view}
            text={page}
            onText={nothing}
            read={sentenceNow}
            act={review}
            language={language}
            later={later ? { second: later, use: nothing, keep: nothing } : undefined}
            words={words}
            sights={sights}
            onSample={nothing}
            samples={about === 'letter' ? LETTER_SAMPLES : about ? MESSAGE_SAMPLES : FIRST_SAMPLES}
            about={
              shown && {
                empty: frontWords(language).empty,
                isOurs: about === 'ours',
                strip: <FrontStrip {...shown} isOurs={about === 'ours'} words={frontWords(language)} known={known && <Known lines={known} language={language} />} isSmall={isBusy(view) || sentence !== undefined || page !== ''} isCompared={(sentence?.borrowed.length ?? 0) > 0} all={<Link href={pathTo(language, 'read')} className="inline-flex min-h-11 items-center px-2 text-body font-semibold underline decoration-1 underline-offset-4">{frontWords(language).all}</Link>} onSignIt={nothing} onStop={nothing} />,
                replies: shown.look && <Replies replies={shown.look.replies} words={frontWords(language)} onUse={nothing} onSignIt={nothing} />,
              }
            }
            addAbout={{ name: frontWords(language).open, open: nothing }}
            onNear={nothing}
            onClear={nothing}
            onDoIt={nothing}
            send={sender && { name: send.it, ...(sender !== 'many' && { app: sender, with: send.with(sender.name) }), go: nothing }}
            onRewrite={nothing}
            did={did}
            trouble={trouble && <TroubleNote trouble={trouble} canRetry={view.canRetry} language={language} words={words} onRetry={nothing} onTakeOver={nothing} />}
          >
            {adding ? (
              <AddFront {...adding} language={language} words={frontWords(language)} onText={nothing} onFile={nothing} onCancel={nothing} />
            ) : rewrite ? (
              <RewriteSheet
                view={REWRITES[rewrite]}
                stage={view}
                language={language}
                words={words}
                act={{ change: nothing, sign: nothing, back: nothing, leave: nothing, use: nothing, signIt: nothing }}
                sounds={{ pick: <HowItSounds view={read({})} words={words.sentence} onPick={nothing} /> }}
                trouble={trouble && <TroubleNote trouble={trouble} canRetry={false} language={language} words={words} onRetry={nothing} onTakeOver={nothing} />}
              />
            ) : (
              facts && <Facts words={words} onNo={nothing} onYes={facts === 'first' ? nothing : undefined} />
            )}
          </Paper>
        }
      />}
      </FrameProvider>
    </AppFrame>
  )
}
