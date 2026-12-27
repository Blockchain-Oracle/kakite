'use client'

import { type CSSProperties, useRef, useState } from 'react'
import type { Cutout } from '@app/ui/signed/cutout'
import { Signer } from '@app/ui/signed/signer'
import { type FilmName, filmOf, PEOPLE, secondsOf } from './films'
import { shown } from './guide'
import { type Beat, LESS_MOVEMENT, signIt, useInView, useMedia, useShow, useWatching, wait } from './show'
import type { LandingWords } from './words'
import { Written } from './written'
import './knows.css'

type CaseId = 'message' | 'letter' | 'memory'
type Case = {
  film: FilmName
  /** What's in front of her, or what it remembers. A word in square brackets is one the answer takes. */
  lines: readonly { who: string; text: string }[]
  /** The answer, with the same words in the same order as `from` names them. */
  answer: string
  /** For each bracketed word of the answer: which bracketed word above it comes from. */
  from: readonly number[]
}

const CASES: Record<CaseId, Case> = {
  message: {
    film: 'about',
    lines: [{ who: '[Sam] Rivera', text: 'Hi! Can we meet [tomorrow at 3]? [Dana] is coming too.' }],
    answer: 'Meet [Sam] and [Dana] [tomorrow at 3].',
    from: [0, 2, 1],
  },
  letter: {
    film: 'water',
    lines: [{ who: 'Marta Ruiz', text: 'The water in the building will be off on [Tuesday], from 9 in the morning until [1]. Please don’t use the washing machine that day.' }],
    answer: 'It’s back at [1] on [Tuesday].',
    from: [1, 0],
  },
  memory: {
    film: 'asked',
    lines: [
      { who: 'Tuesday', text: 'You told Ada you’d call after lunch.' },
      { who: 'Monday', text: '[Sam] asked for [the photos] [by Friday].' },
      { who: 'Sunday', text: 'Mom’s train gets in at 6:15.' },
    ],
    answer: 'Send [Sam] [the photos] [by Friday].',
    from: [0, 1, 2],
  },
}
const ORDER = ['message', 'letter', 'memory'] as const satisfies CaseId[]

const START_MS = 500
const WRITING_MS = 460
const FOUND_MS = 520
const FLY_MS = 640
const APART_MS = 210
const READ_MS = 2_600
const caseMs = (id: CaseId) => START_MS + secondsOf(CASES[id].film) * 1_000 + WRITING_MS + FOUND_MS + FLY_MS + APART_MS * 2 + READ_MS

/** Where this example has got to. Its answer appears once the words it needs have been found. */
type Step = Beat | 'found' | 'answered'
const isFound = (step: Step) => step === 'found' || step === 'answered' || step === 'still'
const isAnswered = (step: Step) => step === 'answered' || step === 'still'

/** Cuts a text at its square brackets, and counts the bracketed words on from `first`. */
const piecesOf = (text: string, first = 0) => text.split(/\[|\]/).map((words, i) => ({ words, nth: i % 2 ? first + (i - 1) / 2 : undefined }))
const countIn = (text: string) => text.split('[').length - 1

/** The words travel from where they were read to their place in the answer. They were there all along, so nothing breaks if this never runs. */
function fly(room: HTMLElement, from: readonly number[]) {
  const places = room.querySelectorAll<HTMLElement>('[data-found]')
  room.querySelectorAll<HTMLElement>('[data-lands]').forEach((word, i) => {
    const start = places[from[i] ?? -1]?.getBoundingClientRect()
    const end = word.getBoundingClientRect()
    if (!start || !end.height) return
    word.animate(
      [
        { transform: `translate(${start.left - end.left}px, ${start.top - end.top}px) scale(${start.height / end.height})`, opacity: 1 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: FLY_MS, delay: i * APART_MS, easing: 'cubic-bezier(0.3, 0, 0.12, 1)', fill: 'backwards' },
    )
  })
}

type KnowsProps = { words: LandingWords['knows']; signerLabel: string }

/** She signs four short words, and the day, the time and the names come from what's in front of her. */
export function Knows({ words, signerLabel }: KnowsProps) {
  const [box, isInView] = useInView(0.45)
  const [signer, setSigner] = useState<Cutout | null>()
  const [picked, setPicked] = useState<{ id: CaseId; times: number }>({ id: 'message', times: 0 })
  const [now, setNow] = useState<{ id: CaseId; step: Step }>({ id: 'message', step: 'still' })
  const [isRunning, setIsRunning] = useState(false)
  const wantsLess = useMedia(LESS_MOVEMENT)
  const isWatching = useWatching()
  const rooms = useRef<Partial<Record<CaseId, HTMLElement | null>>>({})
  const lines = useRef<Partial<Record<CaseId, HTMLDivElement | null>>>({})

  useShow(
    isInView && isWatching && signer !== undefined && !(wantsLess && picked.times === 0),
    `${picked.id}-${picked.times}`,
    async (signal) => {
      let { id } = picked
      setIsRunning(true)
      do {
        const { film, from } = CASES[id]
        const step = (next: Step) => setNow({ id, step: next })
        lines.current[id]?.style.setProperty('--drawn', '0')
        step('said')
        signer?.rest(PEOPLE.you.rest)
        signer?.prepare(filmOf(film))
        await wait(START_MS, signal)
        step('signing')
        await signIt(signer ?? null, film, signal, lines.current[id] ?? null)
        if (signal.aborted) return
        signer?.rest(PEOPLE.you.rest)
        step('writing')
        await wait(WRITING_MS, signal)
        step('found')
        await wait(FOUND_MS, signal)
        step('answered')
        const room = rooms.current[id]
        if (room && !wantsLess) fly(room, from)
        await wait(FLY_MS + APART_MS * 2 + READ_MS, signal)
        if (id === ORDER.at(-1)) shown('knows')
        id = ORDER[(ORDER.indexOf(id) + 1) % ORDER.length] ?? 'message'
      } while (picked.times === 0)
      setIsRunning(false)
    },
    () => {
      setIsRunning(false)
      setNow(({ id }) => ({ id, step: 'still' }))
      signer?.pause()
    },
  )

  const pick = (id: CaseId) => {
    setNow({ id, step: 'still' })
    setPicked(({ times }) => ({ id, times: times + 1 }))
  }

  return (
    <div className="knows">
      <div className="part-head">
        <h2 className="text-section font-[640] text-balance">{words.title}</h2>
        <p className="text-lead text-pretty text-ink-quiet">{words.body}</p>
      </div>
      <div ref={box} data-scene className="knows-room">
        <Signer still={PEOPLE.you.still} label={signerLabel} onReady={setSigner} className="knows-signer" />
        <div className="knows-cases">
          {ORDER.map((id) => {
            const { film, lines: read, answer } = CASES[id]
            const step = now.id === id ? now.step : 'said'
            let counted = 0
            return (
              <div key={id} ref={(room) => void (rooms.current[id] = room)} className="knows-case" data-case={id} data-on={now.id === id} data-found-all={isFound(step)} inert={now.id !== id}>
                <div className="knows-front" lang="en">
                  {read.map(({ who, text }) => {
                    const first = counted
                    counted += countIn(who) + countIn(text)
                    return (
                      <p key={who} data-used={countIn(text) > 0}>
                        <strong>{piecesOf(who, first).map(({ words: piece, nth }, i) => (nth === undefined ? piece : <span key={i} data-found>{piece}</span>))}</strong>{' '}
                        <span>{piecesOf(text, first + countIn(who)).map(({ words: piece, nth }, i) => (nth === undefined ? piece : <span key={i} data-found>{piece}</span>))}</span>
                      </p>
                    )
                  })}
                </div>
                <Written film={film} beat={step === 'found' || step === 'answered' ? 'written' : step} line={(line) => void (lines.current[id] = line)} className="knows-signed" />
                <p className="knows-answer" lang="en" data-in={isAnswered(step)}>
                  {piecesOf(answer).map(({ words: piece, nth }, i) => (nth === undefined ? <span key={i} data-end={piece === '.'}>{piece}</span> : <b key={i} data-lands>{piece}</b>))}
                </p>
                <p className="knows-after" data-in={isAnswered(step)}>{words.after[id]}</p>
              </div>
            )
          })}
        </div>
      </div>
      <ul className="knows-picks">
        {ORDER.map((id) => (
          <li key={id}>
            <button type="button" aria-pressed={now.id === id} onClick={() => pick(id)}>
              {words.cases[id]}
              {now.id === id && isRunning && <span key={picked.times} className="knows-fill" style={{ '--lasts': `${caseMs(id)}ms` } as CSSProperties} />}
            </button>
          </li>
        ))}
        <li>{words.note}</li>
      </ul>
    </div>
  )
}
