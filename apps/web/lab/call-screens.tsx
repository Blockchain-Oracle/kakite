'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { NO_CALL, type CallNow, type CallTrouble } from '@app/core/calls/desk'
import { heard, type Said } from '@app/core/calls/said'
import type { KeptCall } from '@app/core/calls/store'
import type { Language } from '@app/core/i18n'
import { callWords } from '@app/core/i18n/calls'
import { signingWords } from '@app/core/i18n/signing'
import { asWatched, watchingWords } from '@app/core/i18n/watching'
import type { Line } from '@app/core/memory/contract'
import { markFacts, markText } from '@app/core/signing/marks'
import { createSights } from '@app/core/signing/sights'
import { CallFacts } from '@app/ui/calls/call-start'
import type { AnswerProps } from '@app/ui/calls/call-answer'
import { CallStrip } from '@app/ui/calls/call-strip'
import { type CallsAct, CallsView, type CallsViewProps } from '@app/ui/calls/calls-view'
import { WatchStrip } from '@app/ui/calls/watch-strip'
import type { Teller } from '@app/ui/hooks/use-teller'
import type { Watching } from '@app/ui/hooks/use-watching'
import { Facts } from '@app/ui/signing/notices'
import { AT_REST, type SentenceView } from '@app/ui/signing/view'
import { review } from './review'

const nothing = () => {}
const stageAct = { near: nothing, sign: nothing, signHere: nothing, signAgain: nothing, another: nothing, stop: nothing, cancel: nothing, undo: nothing, retry: nothing, doIt: nothing }
const act: CallsAct = { listen: nothing, facts: nothing, end: nothing, sign: nothing, bigger: nothing, hear: nothing, writeAgain: nothing, keep: nothing, another: nothing, open: nothing, onRemoved: nothing, remove: nothing }

const them = (id: string, at: number, text: string, isOpen?: boolean): Said => ({ id, by: 'them', at, to: at + 2_000, text, isOpen })
// What the speech reader really wrote for our example.
const TALK: Said[] = [
  them('a', 400, 'Hi everyone, thanks for joining.'),
  them('b', 3_000, 'Good morning, did you all get my email about the trip to Berlin?'),
  them('c', 7_000, 'Yes, the flight is on Thursday, January 14, at 7:40 in the morning.'),
  them('d', 12_800, 'I still need your passport number by Tuesday.'),
]
const LAST = them('e', 18_000, 'The hotel is 180 dollars a night, and the first two nights are paid. So, can you come with us?')
const LONG = Array.from({ length: 6 }, (_, i) => TALK.map((one) => ({ ...one, id: `${one.id}${i}`, at: one.at + i * 20_000, to: one.at + i * 20_000 + 2_000 }) as Said)).flat()
const yours: Said = { id: 'y', by: 'you', at: 24_000, text: 'Yes, I will be there.', how: 'said' }
const notes = { title: 'Trip to Berlin', about: 'The flight is on Thursday, January 14, at 7:40 in the morning. The hotel is 180 dollars a night, and the first two nights are paid.', asked: ['Send your passport number by Tuesday', 'Say whether you can come'] }
const text = 'Yes, I will be there on Thursday.'
const read = (view: Partial<SentenceView> = {}) => ({ id: 'r', view: { by: 'camera', text, pieces: markFacts(view.text ?? text), shown: 'tidy', isEdited: false, checking: 'agrees', ...view } as SentenceView })
const live = { clip: '/samples/thursday.mp4', mirrored: false }
const kept = (id: string, title: string | undefined, seconds: number): KeptCall => ({ id, at: Date.UTC(2026, 11, 24, 9), seconds, from: 'share', said: TALK, notes: title ? { ...notes, title } : undefined, isOver: true })

// Something playing in a browser: nobody in it is waiting for an answer.
const CLIP: Said[] = [
  them('w1', 400, 'Welcome back to the kitchen.'),
  them('w2', 3_000, 'Today we make bread that needs no kneading at all.'),
  them('w3', 7_000, 'You mix 400 grams of flour with 300 millilitres of water, and a little salt and yeast.'),
  them('w4', 13_000, 'Then you cover it and leave it for 12 hours. Do not put it in the fridge.'),
  them('w5', 21_000, 'The next morning you heat the oven to 230 degrees.'),
]
const signingPart = { view: { phase: 'signing', lines: [], at: 0, film: '/samples/agreements/camera-0.mp4', take: 1 }, isOn: true, tell: nothing, ended: nothing, stop: nothing } satisfies Teller
const quietTeller: Teller = { ...signingPart, view: { phase: 'empty', lines: [], at: 0, take: 0 }, isOn: false }
const watch = (now: Partial<CallNow> = {}, watching: Partial<Watching> = {}, rest: Omit<State, 'now' | 'watching'> = {}): State => ({ now: { step: 'on', from: 'share', isWatching: true, said: CLIP, ...now }, watching, ...rest })
const signed = { part: ['w4'], isNew: false }
const line = (id: string, one: Partial<Line>): Line => ({ id, kind: 'promise', text: '', who: ['Sam'], at: Date.UTC(2026, 11, 20), from: 't', said: 'you', ...one }) as Line
const KNOWN = [line('k1', { kind: 'date', text: 'Dentist', day: '2027-01-14', time: '09:30', who: [] }), line('k2', { text: 'send Sam the plan', by: 'you' })]

type State = {
  watching?: Partial<Watching>
  now?: Partial<CallNow>; view?: Partial<CallsViewProps>; answer?: Partial<AnswerProps>; facts?: 'sound' | 'sound-again' | 'camera'; isStrip?: boolean }
const on = (now: Partial<CallNow> = {}, rest: Omit<State, 'now'> = {}): State => ({ now: { step: 'on', from: 'share', said: [...TALK, LAST], ...now }, ...rest })
const over = (now: Partial<CallNow> = {}): State => ({ now: { step: 'over', from: 'share', seconds: 1_460, said: [...TALK, LAST, yours], notes, isKept: true, ...now } })
const trouble = (why: CallTrouble): State => ({ now: { trouble: why } })
const signing = { view: { ...AT_REST, phase: 'signing', shot: live, handsSeen: true } } satisfies Partial<AnswerProps>

export const CALL_STATES: Record<string, State> = {
  'call-start': {},
  'call-mine': { view: { kept: [kept('1', 'Trip to Berlin', 1_460), kept('2', undefined, 40), kept('3', 'Asking the doctor about the results that came back last week', 700)] } },
  'call-deleted': { view: { kept: [], removed: kept('1', 'Trip to Berlin', 1_460) } },
  'call-facts': { facts: 'sound' },
  'call-facts-watch': { now: { isWatching: true }, facts: 'sound' },
  'call-facts-again': { facts: 'sound-again' },
  'call-refused': trouble('refused'),
  'call-no-sound-shared': trouble('no-sound-shared'),
  'call-used': trouble('your-day-used'),
  'call-asking': { now: { step: 'asking', from: 'share' } },
  'call-opening': { now: { step: 'opening', from: 'mic' } },
  'call-queue': { now: { step: 'queue', from: 'mic', queue: 2 } },
  'call-first': on({ said: [] }),
  'call-on': on({ said: [...TALK.slice(0, 3), them('d', 12_800, 'I still need your passport', true)] }),
  'call-long': on({ said: [...LONG, LAST] }),
  'call-big': on({ said: [...LONG, LAST] }, { view: { isBig: true } }),
  'call-example': on({ from: 'example' }, { view: { act: { ...act, letHerAnswer: nothing } } }),
  'call-signed': on({ isSigned: true, signing: 'So, can you come with us?' }),
  'call-signing-used': on({ isSigningUsed: true }),
  'call-quiet': on({ quiet: 'nobody' }),
  'call-no-sound': on({ said: [], quiet: 'no-sound' }),
  'call-back': on({ step: 'back', said: [...TALK, { id: 'g', by: 'gap', at: 20_000 }] }),
  'call-gap': on({ said: [...TALK, { id: 'g', by: 'gap', at: 20_000, to: 27_000 }, LAST] }),
  'call-camera-facts': on({}, { facts: 'camera' }),
  'call-answering': on({}, { answer: signing }),
  'call-reading': on({}, { answer: { view: { ...AT_REST, phase: 'reading', shot: live } } }),
  'call-answer': on({}, { answer: { read: read() } }),
  // What the example answers, for the judges' list.
  'call-answer-example': on({}, { answer: { read: read({ text: 'Yes, I will be there.', pieces: markFacts('Yes, I will be there.'), out: 'Yes, I will be there.' }) } }),
  'call-answer-mic': on({ from: 'mic' }, { answer: { read: read({ checking: 'waiting' }), leads: 'say' } }),
  'call-answer-differs': on({}, { answer: { read: read({ checking: 'differs', readings: { first: markText('I will be there on Tuesday.', ['Tuesday']), second: markText('I will be there on Thursday.', ['Thursday']), secondText: 'I will be there on Thursday.' } }) } }),
  'call-answer-lost': on({}, { answer: { view: { ...AT_REST, phase: 'failed', trouble: 'nothing-seen' } } }),
  'call-typing': on({}, { answer: { typed: 'Yes, but I can only stay until Friday.' } }),
  'call-saying': on({ from: 'mic', saying: text }, { answer: { saying: text } }),
  'call-copied': on({ said: [...TALK, LAST, { ...yours, how: 'copied' } as Said] }, { answer: { sent: { how: 'copied' } } }),
  'call-not-said': on({}, { answer: { sent: { how: 'not-said', text } } }),
  'call-later': on({ said: [...TALK, LAST, yours] }, { answer: { later: { second: 'I will not be there.', use: nothing, keep: nothing } } }),
  'call-floating': on({}, { view: { elsewhere: 'It’s in the small window now.', float: { isOn: true, open: nothing, close: nothing } } }),
  'call-writing': over({ notes: undefined, writing: 'waiting' }),
  'call-notes': over(),
  'call-notes-failed': over({ notes: undefined, writing: 'failed' }),
  'call-short': over({ notes: undefined, writing: 'short', seconds: 12, said: TALK.slice(0, 1) }),
  'call-cut-off': over({ trouble: 'hearing-used' }),
  'call-not-kept': over({ isKept: false }),
  'call-known': on({}, { view: { known: KNOWN } }),
  'strip-known': on({}, { isStrip: true, view: { known: KNOWN } }),
  'call-watch': watch(),
  'call-watch-first': watch({ said: [] }, { canSign: false }),
  'call-watch-part': watch({}, signed),
  'call-watch-kept': watch({ isKept: true }, { isNew: false }),
  'call-watched': watch({ step: 'over', seconds: 640, said: CLIP }),
  'call-watched-summed': watch({ step: 'over', seconds: 640, isKept: true, notes: { title: 'Bread without kneading', about: 'You mix 400 grams of flour with 300 millilitres of water, salt and yeast, leave it covered for 12 hours, and bake it at 230 degrees.', asked: [] } }),
  'strip-watch': watch({}, {}, { isStrip: true }),
  'strip-watch-part': watch({}, signed, { isStrip: true }),
  'call-hours': on(),
  'strip-hours': on({}, { isStrip: true }),
  'strip-on': on({ said: [...LONG, LAST] }, { isStrip: true }),
  'strip-answering': on({}, { isStrip: true, answer: signing }),
  'strip-answer': on({}, { isStrip: true, answer: { read: read() } }),
  'strip-signed': on({ said: [...LONG, LAST], isSigned: true }, { isStrip: true }),
  'strip-no-sound': on({ said: [], quiet: 'no-sound' }, { isStrip: true }),
}

/** A voice that never says the same thing twice, for the line under the words. */
const talking = () => Math.max(0, Math.sin(performance.now() / 260) * 0.45 + Math.sin(performance.now() / 97) * 0.35)
const silent = () => 0
const noSubscription = () => nothing
const isPhone = () => innerWidth < 700
const never = () => false

/** Two hours into a call, with somebody still talking: a new word every tenth of a second. */
const TWO_HOURS = Array.from({ length: 300 }, (_, i) => [...TALK, LAST].map((one) => ({ ...one, id: `${one.id}${i}`, at: one.at + i * 24_000, to: one.at + i * 24_000 + 2_000 }) as Said)).flat()
function useHours(isOn: boolean) {
  const [said, setSaid] = useState<readonly Said[]>(TWO_HOURS)
  useEffect(() => {
    if (!isOn) return
    const spoken = 'And then we take the train to the hotel, which is right beside the station, so nobody has to walk far.'.split(' ')
    let at = 0
    const timer = setInterval(() => {
      const turn = Math.floor(at / spoken.length)
      const word = (at % spoken.length) + 1
      setSaid((all) => heard(all, { id: `new${turn}`, text: spoken.slice(0, word).join(' '), isDone: word === spoken.length, now: 300 * 24_000 + at * 100 }))
      at++
    }, 100)
    return () => clearInterval(timer)
  }, [isOn])
  return isOn ? { said } : undefined
}

/** Everything a state of a call needs, wherever it's shown. */
export function useCallShot(state: string, language: Language) {
  const { now, view, answer, facts, watching } = CALL_STATES[state] ?? {}
  const isSmall = useSyncExternalStore(noSubscription, isPhone, never)
  const hours = useHours(state.endsWith('-hours'))
  const [sights] = useState(createSights)
  const [startedAt] = useState(() => Date.now() - 252_000)
  const words = now?.isWatching ? asWatched(callWords(language), language) : callWords(language)
  const signingNow = signingWords(language)
  const answering: NonNullable<CallsViewProps['answering']> = { answer: { view: AT_REST, onTyped: nothing, sights, leads: 'copy', onSend: nothing, onHush: nothing, voice: 'higher', onVoice: nothing, speakers: [], speaker: '', onSpeaker: nothing, hasSpoken: false, onDrop: nothing, act: stageAct, review, language, words, signing: signingNow, ...answer }, quick: { onOneMoment: nothing, onType: nothing } }
  const props: CallsViewProps = {
    now: { ...NO_CALL, startedAt, ...now, ...hours },
    answering,
    watching: watching && { part: undefined, isNew: true, canSign: true, signPart: nothing, stop: nothing, turn: nothing, ...watching },
    teller: watching?.part ? signingPart : quietTeller,
    ways: isSmall ? ['mic', 'example'] : ['share', 'mic', 'watch', 'example'],
    facts:
      facts === 'camera' ? (
        <Facts words={signingNow} onYes={nothing} onNo={nothing} />
      ) : facts ? (
        <CallFacts isVideo={now?.isWatching} words={words} signing={signingNow} onYes={facts === 'sound' ? nothing : undefined} onNo={nothing} />
      ) : undefined,
    kept: [],
    isBig: false,
    isHeard: false,
    float: isSmall ? undefined : { isOn: false, open: nothing, close: nothing },
    language,
    words,
    act: { ...act, signNotes: language === 'en' && now?.notes ? nothing : undefined },
    level: now?.quiet ? silent : talking,
    ...view,
  }
  return { props, answering }
}

export function CallShot({ state, language }: { state: string; language: Language }) {
  const { props, answering } = useCallShot(state, language)
  if (!CALL_STATES[state]?.isStrip) return <CallsView {...props} />
  return (
    <div className="fixed inset-0 z-50">
      {props.watching && props.teller ? (
        <WatchStrip now={props.now} watching={props.watching} teller={props.teller} level={props.level} words={props.words} says={watchingWords(language)} onKeep={nothing} onEnd={nothing} />
      ) : (
        <CallStrip now={props.now} {...answering} level={props.level} known={props.known ?? []} language={language} words={props.words} signing={signingWords(language)} onSign={nothing} onEnd={nothing} />
      )}
    </div>
  )
}
